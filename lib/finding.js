'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { approvedPeers } = require('./workspace');
const { git, repo, status } = require('./git');
const { digest, zonePath, optionalRead, atomicWrite, writeNew, object, nonempty, jsonRead } = require('./files');
const {
  classes, address, revision, isProjectMarkdown, frontMatter, splitFrontMatter, indexRecords, metadata, newId,
  renderRecord, dateToday, headingExists, holdsCurrentWork,
} = require('./records');
const { relocate, applyChanges } = require('./archive');
const { formerAddresses } = require('./handover');

const start = '<!-- ctx:evidence:begin -->';
const end = '<!-- ctx:evidence:end -->';

// Decode one YAML scalar as the earlier serializer wrote it. Single quotes escape an apostrophe by doubling it;
// double quotes use backslash escapes, which JSON shares for the characters it allows. An undecodable value is
// returned as undefined, so the earlier fingerprint simply cannot match.
function yamlScalar(raw) {
  if (raw.startsWith("'")) {
    const inner = raw.slice(1, -1);
    // Every apostrophe inside must be part of a doubled pair.
    return raw.length > 1 && raw.endsWith("'") && !inner.replaceAll("''", '').includes("'") ? inner.replaceAll("''", "'") : undefined;
  }
  if (raw.startsWith('"')) {
    try { return JSON.parse(raw); } catch { return undefined; }
  }
  return raw;
}

// A stored revision may predate the JSON migration, when metadata was YAML. The kit no longer ships a YAML
// parser, so read only the top-level scalar keys that the finding fingerprint uses. Anything else is unusable.
function historicalRecord(bytes) {
  let parts;
  try { parts = splitFrontMatter(bytes); } catch { return null; }
  if (!parts) return null;
  let data;
  try { data = jsonRead(parts.payload); } catch {
    data = {};
    for (const line of parts.payload.split(/\r?\n/)) {
      const match = /^(id|scope|feature|release):[ \t]*(.*?)[ \t]*$/.exec(line);
      if (match) data[match[1]] = yamlScalar(match[2]);
    }
  }
  return object(data) ? { data, body: parts.body.replace(/\r\n/g, '\n') } : null;
}

// Read a record at a stored revision by its stable ID. The current path is tried first; after a move, the
// revision is searched for the ID and the single file whose metadata carries it is used.
function recordAtRevision(zone, sha, file, id) {
  const read = relative => {
    const shown = git(zone, ['show', sha + ':' + relative], { allow: [128] });
    const record = shown.status === 0 ? historicalRecord(shown.stdout) : null;
    return record?.data.id === id ? { ...record, bytes: shown.stdout } : null;
  };
  const direct = read(file);
  if (direct) return direct;
  const hits = git(zone, ['grep', '-l', '-z', '-F', '-e', id, sha], { allow: [1, 128] }).stdout.split('\0').filter(Boolean)
    .map(hit => hit.slice(sha.length + 1)).filter(isProjectMarkdown);
  const matches = hits.map(read).filter(Boolean);
  return matches.length === 1 ? matches[0] : null;
}

function evidenceAt(zones, entry) {
  if (!object(entry) || !nonempty(entry.record) || !nonempty(entry.path) || !isProjectMarkdown(entry.path) ||
      !nonempty(entry.revision) || !revision.test(entry.revision) || !nonempty(entry.locator) || !nonempty(entry.quote)) {
    throw new Error('Each evidence entry needs record, project path, revision, locator and exact quotation');
  }
  const parsed = address.exec(entry.record);
  if (!parsed || !Object.hasOwn(zones, parsed[1])) throw new Error('Evidence address is outside the approved device map: ' + entry.record);
  const [, handle, id] = parsed;
  const zone = zones[handle];
  const file = zonePath(zone, entry.path);
  let bytes;
  let committedHash;
  let committedBody;
  let head;
  try { head = repo(zone); } catch (error) { if (entry.revision !== 'unknown') throw error; }
  const get = rev => git(zone, ['show', rev + ':' + entry.path], { allow: [128] });
  if (head) {
    const stored = get(head);
    const saved = stored.status === 0 ? frontMatter(stored.stdout) : null;
    if (saved?.data.id === id) {
      committedHash = digest(stored.stdout.replace(/\r\n/g, '\n'));
      committedBody = saved.body;
    }
  }
  if (entry.revision === 'wip' || entry.revision === 'unknown') {
    bytes = optionalRead(file);
    if (entry.revision === 'wip' && (!head || !status(zone).some(item => item.path === entry.path))) {
      throw new Error('WIP requires an observed saved Git change: ' + entry.record);
    }
  } else {
    const record = get(entry.revision);
    if (record.status === 0) bytes = record.stdout;
  }
  if (!bytes) throw new Error('Unreadable evidence: ' + entry.record + ' at ' + entry.revision);
  const record = frontMatter(bytes);
  const quote = entry.quote.trim().replace(/\r\n/g, '\n');
  if (record?.data.id !== id || !record.body.includes(quote)) throw new Error('The quotation is absent from ' + entry.record + ' at the supplied revision');
  if (!headingExists(record.body, entry.locator) && !record.body.includes(entry.locator) && entry.locator !== record.data.source_locator) {
    const line = /^L(\d+)(?:-L?(\d+))?$/.exec(entry.locator);
    const range = line && bytes.replace(/\r\n/g, '\n').split('\n').slice(Number(line[1]) - 1, Number(line[2] ?? line[1]));
    if (!range || !range.join('\n').includes(quote)) throw new Error('The locator is absent from ' + entry.record);
  }
  if (entry.deleted && (['unknown', 'wip'].includes(entry.revision) || indexRecords(zone).has(id))) {
    throw new Error('Deleted evidence requires the last commit and an absent current ID: ' + entry.record);
  }
  return {
    ...entry, quote, committedBody, addresses: [entry.record, ...formerAddresses(record.data)], title: record.data.title, author: record.data.author ?? record.data.owner,
    scope: record.data.scope, feature: record.data.feature, release: record.data.release,
    bytesHash: digest(bytes.replace(/\r\n/g, '\n')), committedHash: committedHash ?? null,
  };
}

function showEvidence(item) {
  const revisionLabel = item.revision === 'wip' ? 'wip (saved draft)'
    : item.revision === 'unknown' ? 'unknown commit state' : item.revision + (item.deleted ? ' (last available revision)' : '');
  return [
    '- Record: `' + item.record + '` · ' + item.title,
    '- Path: `' + item.path + '` · locator: ' + item.locator,
    '- Author: ' + item.author + ' · revision: ' + revisionLabel,
    '',
    ...item.quote.split('\n').map(line => '> ' + line), '',
  ].join('\n');
}

// The positions of a pair in a finding's records, also when a record was cited before someone took it over.
function pairOrder(pair, records) {
  if (!Array.isArray(records) || records.length !== 2) return undefined;
  return [[0, 1], [1, 0]].find(order => order.every((item, i) => pair[item].addresses.includes(records[i])));
}

// The committed hash to compare with the one a finding stored. A takeover rewrites a record's metadata, so a copy
// with the text of its original keeps the original's hash.
function comparableHash(zones, item, ref) {
  if (ref === item.record || !item.committedHash) return item.committedHash;
  const [, handle, id] = address.exec(ref);
  try {
    const entries = indexRecords(zones[handle]).get(id) ?? [];
    const stored = entries.length === 1 ? git(zones[handle], ['show', 'HEAD:' + entries[0].path]).stdout : '';
    return frontMatter(stored)?.body === item.committedBody ? digest(stored.replace(/\r\n/g, '\n')) : item.committedHash;
  } catch {
    return item.committedHash;
  }
}

function planFinding(context, input, options) {
  if (input?.class === 'unrelated') return { action: 'skip', reason: 'unrelated pair', notify: false };
  if (!object(input) || !Array.isArray(input.evidence) || input.evidence.length !== 2 ||
      !classes.includes(input.class) || !['subject', 'question', 'ask', 'consequence'].every(key => nonempty(input[key])) ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.subject)) {
    throw new Error('Supply class, kebab-case subject, question, ask, consequence and two evidence entries');
  }
  const zones = { [context.member.handle]: context.zone, ...approvedPeers(context, options.state) };
  let pair = input.evidence.map(item => evidenceAt(zones, item)).sort((a, b) => a.record.localeCompare(b.record));
  let records = pair.map(item => item.record);
  if (records[0] === records[1] || !records.some(ref => ref.startsWith(context.member.handle + ':'))) {
    throw new Error('Use two distinct records, including one from the active owner’s zone');
  }
  const { zone, member } = context;
  const own = indexRecords(zone);
  const matched = [...own.values()].flat().filter(item =>
    item.data.id.startsWith('FND-') && pairOrder(pair, item.data.records));
  // A finding for the current addresses wins over one from before a takeover.
  const exact = matched.filter(item => item.data.records.every(ref => records.includes(ref)));
  if (exact.length > 1 || (!exact.length && matched.length > 1)) throw new Error('The record pair already has more than one finding');
  const finding = exact[0] ?? matched[0];
  const previous = finding?.data;
  if (previous) {
    // Keep the stored order: the fingerprint and the hashes follow it.
    pair = pairOrder(pair, previous.records).map(i => pair[i]);
    records = pair.map(item => item.record);
  }
  const currentCommits = pair.map(item => item.committedHash);
  const comparable = previous ? pair.map((item, i) => comparableHash(zones, item, previous.records[i])) : currentCommits;
  if (previous?.status === 'not-relevant' && !pair.some((item, i) => comparable[i] && comparable[i] !== previous.committed_hashes?.[i])) {
    return { action: 'skip', reason: 'pair is marked not-relevant until one record changes in a commit', id: previous.id, notify: false };
  }
  const subjects = object(previous?.subjects) ? { ...previous.subjects } : {};
  const priorSubject = Object.hasOwn(subjects, input.subject) ? subjects[input.subject] : undefined;
  // Material evidence is the cited passage, its scope keys and its draft or deletion state. A whole-file hash
  // would reopen a resolved finding whenever an unrelated section of either record changed.
  const fingerprint = digest(JSON.stringify(pair.map(item => [item.quote, item.scope, item.feature, item.release,
    item.revision === 'wip', item.revision === 'unknown', Boolean(item.deleted)])));
  // Subjects saved before fingerprint_version 2 used a formula that also hashed the whole file. Accept a
  // match against that formula so existing findings keep their status; the subject then moves to version 2.
  const legacyFingerprint = () => digest(JSON.stringify(pair.map(item => [item.quote, item.scope, item.feature, item.release,
    item.bytesHash, item.revision === 'wip', item.revision === 'unknown', Boolean(item.deleted)])));
  // If a cited file changed elsewhere before the first review after the upgrade, rebuild the earlier fingerprint
  // from the revisions stored with the subject. A match proves the same passages were cited then; the evidence is
  // unchanged when their scope keys and draft or deletion state equal the current ones.
  const legacyAtSaved = () => {
    const saved = priorSubject.revisions;
    if (!Array.isArray(saved) || saved.length !== pair.length) return false;
    const old = [];
    for (const [i, item] of pair.entries()) {
      if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(saved[i] ?? '')) return false;
      const [, handle, id] = address.exec(item.record);
      let record;
      // An unreadable historical revision only means the earlier fingerprint cannot be rebuilt.
      try { record = recordAtRevision(zones[handle], saved[i], item.path, id); } catch { return false; }
      if (!record?.body.includes(item.quote)) return false;
      old.push({ item, data: record.data, bytesHash: digest(record.bytes.replace(/\r\n/g, '\n')) });
    }
    const keys = ({ item, data }) => [item.quote, data.scope, data.feature, data.release];
    const earlier = digest(JSON.stringify(old.map(entry => [...keys(entry), entry.bytesHash, false, false, Boolean(entry.item.deleted)])));
    return earlier === priorSubject.fingerprint &&
      digest(JSON.stringify(old.map(entry => [...keys(entry), false, false, Boolean(entry.item.deleted)]))) === fingerprint;
  };
  const sameEvidence = priorSubject !== undefined && (priorSubject.fingerprint === fingerprint ||
    (priorSubject.fingerprint_version === undefined && (priorSubject.fingerprint === legacyFingerprint() || legacyAtSaved())));
  const revisions = pair.map(item => item.revision);
  const material = !sameEvidence || previous?.status === 'not-relevant';
  const substart = '<!-- ctx:subject:' + input.subject + ':begin -->';
  const subend = '<!-- ctx:subject:' + input.subject + ':end -->';
  const subjectBlock = [
    substart, '', '### ' + input.subject.replaceAll('-', ' '), '',
    '#### Evidence A', '', showEvidence(pair[0]), '#### Evidence B', '', showEvidence(pair[1]),
    '**Practical consequence:** ' + input.consequence, '', '**Question for ' + input.ask + ':** ' + input.question, '',
    subend,
  ].join('\n');
  const date = dateToday();
  const id = previous?.id ?? newId(zone, 'FND', date);
  const initial = metadata('FND', id, member.handle, input.title ?? input.subject.replaceAll('-', ' '), date);
  const data = {
    ...(previous ?? initial), records, revisions, class: input.class, question: input.question, ask: input.ask,
    committed_hashes: currentCommits, subjects: { ...subjects, [input.subject]: { fingerprint, fingerprint_version: 2, revisions } },
  };
  const deletedRecords = pair.filter(item => item.deleted).map(item => item.record);
  if (deletedRecords.length || 'deleted_records' in data) data.deleted_records = deletedRecords;
  let body = finding?.body ?? '\n# ' + data.title + '\n\n## Evidence\n\n' + start + '\n' + end + '\n\n## Discussion and resolution\n';
  if (!body.includes(start + '\n') || !body.includes(end)) throw new Error('Existing finding needs explicit evidence markers before update');
  if (body.includes(substart)) {
    const from = body.indexOf(substart);
    const to = body.indexOf(subend, from);
    if (to === -1) throw new Error('Existing evidence section is incomplete');
    body = body.slice(0, from) + subjectBlock + body.slice(to + subend.length);
  } else {
    body = body.replace(end, () => subjectBlock + '\n' + end);
  }
  if (finding && !material && JSON.stringify(data) === JSON.stringify(previous) && body === finding.body) {
    return { action: 'skip', reason: 'the same evidence was already recorded', id, notify: false };
  }
  if (finding && material) {
    if (['resolved', 'not-relevant'].includes(data.status)) {
      data.status = 'open';
      delete data.resolution_decision_id;
    }
    body += '\n- ' + date + ': evidence updated for ' + input.subject + '. Previous revisions: ' +
      (priorSubject?.revisions ?? previous.revisions ?? []).join(', ') + '.\n';
  }
  data.updated = date;
  const relative = finding?.path ?? 'findings/' + id + '.md';
  const file = zonePath(zone, relative);
  const target = renderRecord(data, body);
  const before = optionalRead(file);
  const register = zonePath(zone, path.posix.dirname(relative) + '/README.md');
  const registerBefore = fs.readFileSync(register, 'utf8');
  const registerLine = '| [' + id + '](' + path.posix.basename(relative) + ') | ' + String(data.title).replace(/[\r\n|]/g, ' ') + ' | ' + data.status + ' |';
  const row = new RegExp('^\\|\\s*\\[' + id + '\\][^\\n]*$', 'm');
  const registerAfter = row.test(registerBefore) ? registerBefore.replace(row, () => registerLine)
    : registerBefore.trimEnd() + '\n' + registerLine + '\n';
  const recheckEvidence = () => {
    for (const item of pair) {
      const latest = evidenceAt(zones, item);
      if (latest.bytesHash !== item.bytesHash || latest.committedHash !== item.committedHash) {
        throw new Error('Evidence changed since preview: ' + item.record);
      }
    }
  };
  // A finding that reopens while archived returns to findings/, so current work never stays in the archive.
  if (finding?.path.startsWith('archive/') && holdsCurrentWork(data)) {
    const to = 'findings/' + path.posix.basename(finding.path);
    if (fs.existsSync(zonePath(zone, to))) throw new Error('Destination already exists: ' + to);
    const restored = { ...data };
    delete restored.archived_at;
    delete restored.archived_from;
    const changes = relocate(zone, [{ from: finding.path, to, text: renderRecord(restored, body) }]);
    return { action: 'update', id, notify: material, file: zonePath(zone, to), relative: to, before,
      target: changes.find(item => item.relative === to).after, moved: { from: finding.path, to }, changes, zone, recheckEvidence };
  }
  return { action: finding ? 'update' : 'create', id, notify: material, file, relative, before, target,
    register, registerBefore, registerAfter, recheckEvidence };
}

function applyFinding(plan) {
  if (plan.action === 'skip') return;
  plan.recheckEvidence();
  if (plan.changes) {
    applyChanges(plan.zone, plan.changes);
    return;
  }
  if (optionalRead(plan.file) !== plan.before || fs.readFileSync(plan.register, 'utf8') !== plan.registerBefore) {
    throw new Error('Finding or register changed after preview');
  }
  if (plan.action === 'create') {
    if (!writeNew(plan.file, plan.target)) throw new Error('Finding ID collision; repeat the plan');
  } else {
    atomicWrite(plan.file, plan.target);
  }
  if (plan.registerAfter !== plan.registerBefore) atomicWrite(plan.register, plan.registerAfter);
}

module.exports = { planFinding, applyFinding };
