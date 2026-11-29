'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { zonePath, optionalRead, atomicWrite, writeNew, nonempty } = require('./files');
const {
  definitions, idPattern, idText, indexRecords, markdownPaths, isProjectMarkdown, withoutFences, splitFrontMatter,
  frontMatter, renderRecord, dateToday, dateValid, tier, retired, closed, inFlight,
} = require('./records');
const { status } = require('./git');

const msPerDay = 24 * 60 * 60 * 1000;
const daysBetween = (date, today) => dateValid(date) ? Math.floor((Date.parse(today) - Date.parse(date)) / msPerDay) : null;
const sessionKinds = new Set(['session', 'meeting']);
const mention = new RegExp('(?<![\\w-])(?:([a-z0-9]+(?:-[a-z0-9]+)*):)?(' + idText + ')(?![\\w-])', 'g');

// IDs of this zone's records that a text mentions, either bare or addressed with the owner's handle.
function mentions(text, handle) {
  const ids = new Set();
  for (const match of text.matchAll(mention)) if (!match[1] || match[1] === handle) ids.add(match[2]);
  return ids;
}

const supersedes = (data, id, handle) => Array.isArray(data.supersedes) &&
  data.supersedes.some(ref => ref === id || ref === handle + ':' + id);

// Which records a lifecycle archive may move, which are held back by current work, and which need an owner review.
function analyze(context, { today = dateToday(), olderThan = 90, reviewAfter = 365 } = {}) {
  if (!dateValid(today)) throw new Error('Expected today as YYYY-MM-DD');
  for (const [label, value] of [['older-than', olderThan], ['review-after', reviewAfter]]) {
    if (!Number.isInteger(value) || value < 0) throw new Error('--' + label + ' must be a whole number of days');
  }
  const { zone, member } = context;
  const index = indexRecords(zone);
  const records = [...index.values()].flat();
  const working = new Set(status(zone).flatMap(item => [item.path, item.from].filter(Boolean)));
  // Current work keeps a record out of the archive: in-flight or current records, and the context files.
  const holders = new Map();
  const hold = (id, by) => holders.set(id, [...(holders.get(id) ?? []), by]);
  const cited = new Set();
  for (const record of records) {
    if (record.path.startsWith('archive/')) continue;
    const ids = mentions(JSON.stringify(record.data) + '\n' + record.body, member.handle);
    ids.delete(record.data.id);
    for (const id of ids) {
      if (supersedes(record.data, id, member.handle)) continue;
      cited.add(id);
      if (tier(record.path, record.data) === 'active') hold(id, record.data.id);
    }
  }
  for (const file of markdownPaths(zone).filter(item => item.startsWith('context/'))) {
    for (const id of mentions(fs.readFileSync(zonePath(zone, file), 'utf8'), member.handle)) hold(id, file);
  }
  const latestSession = records.filter(item => item.data.kind === 'session' && !item.path.startsWith('archive/') && dateValid(item.data.created))
    .map(item => item.data.created).sort().at(-1);
  const report = { today, older_than_days: olderThan, review_after_days: reviewAfter, candidates: [], blocked: [], review_due: [], restore: [] };
  const entry = ({ path: file, data }) => ({ id: data.id, path: file, kind: data.kind, status: data.status, updated: data.updated });
  const blockers = record => {
    const reasons = [];
    if ((index.get(record.data.id) ?? []).length > 1) reasons.push('duplicate ID');
    if (working.has(record.path)) reasons.push('uncommitted changes; save or set them aside first');
    const by = holders.get(record.data.id) ?? [];
    if (by.length) reasons.push('cited by current work');
    return { reasons, by };
  };
  for (const record of records) {
    const { data } = record;
    if (record.path.startsWith('archive/')) {
      if (inFlight.has(data.status)) report.restore.push({ ...entry(record), reason: 'status ' + data.status + ' is current work' });
      continue;
    }
    const sinceUpdate = daysBetween(data.updated, today);
    let reason;
    if (retired.has(data.status)) reason = 'final status ' + data.status;
    else if (closed.has(data.status) && sinceUpdate !== null && sinceUpdate >= olderThan) reason = data.status + ' ' + sinceUpdate + ' days ago';
    else if (sessionKinds.has(data.kind) && !(data.kind === 'session' && data.created === latestSession)) {
      const sinceCreated = daysBetween(data.created, today);
      if (sinceCreated !== null && sinceCreated >= olderThan) reason = data.kind + ' from ' + sinceCreated + ' days ago';
    } else if (data.kind === 'source' && data.status === 'captured' && !cited.has(data.id) && sinceUpdate !== null && sinceUpdate >= olderThan) {
      reason = 'source no current record cites';
    }
    if (reason) {
      const { reasons, by } = blockers(record);
      if (reasons.length) report.blocked.push({ ...entry(record), reason: reasons.join('; '), by });
      else report.candidates.push({ ...entry(record), reason });
      continue;
    }
    // Age alone never archives a record. It asks the owner to confirm the record still applies.
    if (tier(record.path, data) === 'active' && !sessionKinds.has(data.kind) && data.kind !== 'source') {
      const reviewed = dateValid(data.last_reviewed) ? data.last_reviewed : data.updated;
      const days = daysBetween(reviewed, today);
      if (days !== null && days >= reviewAfter) report.review_due.push({ ...entry(record), last_reviewed: reviewed, days });
    }
  }
  return { report, index, blockers };
}

function archiveReport(context, options) {
  return analyze(context, options).report;
}

function rewriteTarget(raw, fileOld, fileNew, mapping) {
  const wrapped = raw.startsWith('<') && raw.endsWith('>');
  const value = wrapped ? raw.slice(1, -1) : raw;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('#') || value.startsWith('/')) return raw;
  const hash = value.indexOf('#');
  const rawPath = hash === -1 ? value : value.slice(0, hash);
  const anchor = hash === -1 ? '' : value.slice(hash);
  let decoded;
  try { decoded = decodeURIComponent(rawPath); } catch { return raw; }
  if (!decoded) return raw;
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(fileOld), decoded)).replace(/\/$/, '');
  if (resolved === '..' || resolved.startsWith('../')) return raw;
  const target = mapping.get(resolved) ?? resolved;
  if (target === resolved && fileOld === fileNew) return raw;
  let next = path.posix.relative(path.posix.dirname(fileNew), target) || path.posix.basename(target);
  if (decoded.endsWith('/')) next += '/';
  if (next === decoded) return raw;
  const encoded = rawPath === decoded ? next : encodeURI(next);
  return wrapped ? '<' + encoded + anchor + '>' : encoded + anchor;
}

// Rewrite relative Markdown links after records move. Quotations and code blocks keep their exact bytes.
function rewriteLinks(text, fileOld, fileNew, mapping) {
  let header = '';
  let body = text;
  try {
    const parts = splitFrontMatter(text);
    if (parts) {
      header = text.slice(0, text.length - parts.body.length);
      body = parts.body;
    }
  } catch { /* an unterminated header is reported by the checker */ }
  const masked = withoutFences(body).split('\n');
  const fix = target => rewriteTarget(target, fileOld, fileNew, mapping);
  const lines = body.split('\n').map((line, i) => {
    if (masked[i] !== line || /^ {0,3}>/.test(line)) return line;
    return line
      .replace(/(\]\(\s*)(<[^>]+>|[^\s)]+)(?=(?:\s+["'][^"']*["'])?\s*\))/g, (all, before, target) => before + fix(target))
      .replace(/^(\s*\[[^\]]+\]:\s*)(<[^>]+>|\S+)/, (all, before, target) => before + fix(target));
  });
  return header + lines.join('\n');
}

const registerOf = relative => relative.split('/')[0] + '/README.md';
const rowPattern = id => new RegExp('^\\| \\[' + id + '\\][^\\n]*(?:\\n|$)', 'm');

// File changes that move records, keep their register rows and update every relative link in the zone.
function relocate(zone, moves) {
  const mapping = new Map(moves.map(move => [move.from, move.to]));
  const texts = new Map();
  const entry = relative => {
    if (!texts.has(relative)) {
      const before = optionalRead(zonePath(zone, relative));
      texts.set(relative, { before, after: before });
    }
    return texts.get(relative);
  };
  for (const move of moves) {
    const { data } = frontMatter(move.text);
    const from = entry(registerOf(move.from));
    if (from.after !== undefined) from.after = from.after.replace(rowPattern(data.id), '');
    const to = entry(registerOf(move.to));
    if (to.after === undefined) throw new Error('Missing register ' + registerOf(move.to));
    const link = path.posix.relative(path.posix.dirname(registerOf(move.to)), move.to);
    to.after = to.after.replace(rowPattern(data.id), '').trimEnd() + '\n| [' + data.id + '](' + link + ') | ' +
      String(data.title).replace(/[\r\n|]/g, ' ') + ' | ' + data.status + ' |\n';
  }
  const moved = new Set(mapping.keys());
  for (const file of new Set([...markdownPaths(zone), 'README.md', 'CHANGELOG.md', ...[...texts.keys()]])) {
    if (moved.has(file)) continue;
    const item = entry(file);
    if (item.after !== undefined) item.after = rewriteLinks(item.after, file, file, mapping);
  }
  const changes = [];
  for (const [relative, { before, after }] of texts) {
    if (before !== after) changes.push({ relative, before, after });
  }
  for (const move of moves) {
    changes.push({ relative: move.to, before: undefined, after: rewriteLinks(move.text, move.from, move.to, mapping), from: move.from });
    changes.push({ relative: move.from, before: fs.readFileSync(zonePath(zone, move.from), 'utf8'), after: undefined });
  }
  return changes;
}

function planArchive(context, { ids, restore = false, today = dateToday(), olderThan, reviewAfter } = {}) {
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => idPattern.test(id))) throw new Error('Supply record IDs with --id');
  const { zone } = context;
  const { index, blockers } = analyze(context, { today, olderThan, reviewAfter });
  const moves = [];
  const targets = new Set();
  for (const id of new Set(ids)) {
    const entries = index.get(id) ?? [];
    if (entries.length !== 1) throw new Error(entries.length ? 'Ambiguous ' + id + ' at ' + entries.map(item => item.path).join(', ') : 'No record ' + id + ' in this zone');
    const record = entries[0];
    const prefix = idPattern.exec(id)[1];
    const statuses = definitions[prefix]?.[2] ?? [];
    const data = { ...record.data };
    let to;
    if (!restore) {
      if (record.path.startsWith('archive/')) throw new Error(id + ' is already archived');
      if (inFlight.has(data.status)) throw new Error(id + ' has status ' + data.status + '. Archive finished records: set a final status first');
      const { reasons, by } = blockers(record);
      if (reasons.length) throw new Error(id + ' cannot be archived: ' + reasons.join('; ') + (by.length ? ' (' + by.join(', ') + ')' : ''));
      to = 'archive/' + path.posix.basename(record.path);
      if (data.status === 'current') data.status = 'archived';
      Object.assign(data, { updated: today, archived_at: today, archived_from: record.path });
    } else {
      if (!record.path.startsWith('archive/')) throw new Error(id + ' is not archived');
      if (blockers(record).reasons.some(reason => reason.startsWith('uncommitted'))) throw new Error(id + ' has uncommitted changes; save or set them aside first');
      const section = definitions[prefix]?.[0];
      if (!section) throw new Error('Unknown record kind for ' + id);
      const former = data.archived_from;
      to = nonempty(former) && former.split('/')[0] === section && isProjectMarkdown(former) &&
        path.posix.basename(former) === path.posix.basename(record.path) ? former : section + '/' + path.posix.basename(record.path);
      if (data.status === 'archived' && statuses.includes('needs_review')) data.status = 'needs_review';
      delete data.archived_at;
      delete data.archived_from;
      data.updated = today;
    }
    if (targets.has(to) || fs.existsSync(zonePath(zone, to))) throw new Error('Destination already exists: ' + to);
    targets.add(to);
    moves.push({ id, from: record.path, to, status: data.status, text: renderRecord(data, record.body) });
  }
  return { action: restore ? 'restore' : 'archive', moves: moves.map(({ text, ...move }) => move), changes: relocate(zone, moves), zone };
}

// Apply previewed changes only when every affected file still has its previewed bytes.
function applyChanges(zone, changes) {
  for (const change of changes) {
    if (optionalRead(zonePath(zone, change.relative)) !== change.before) throw new Error('Changed after preview: ' + change.relative + '. Preview again.');
  }
  for (const change of changes.filter(item => item.before === undefined)) {
    if (!writeNew(zonePath(zone, change.relative), change.after)) throw new Error('Destination appeared after preview: ' + change.relative);
  }
  for (const change of changes.filter(item => item.before !== undefined && item.after !== undefined)) atomicWrite(zonePath(zone, change.relative), change.after);
  for (const change of changes.filter(item => item.after === undefined)) fs.unlinkSync(zonePath(zone, change.relative));
}

// A readable preview: moved records as a diff of their own text, other files as ordinary edits.
function displayChanges(changes) {
  return changes.filter(item => item.after !== undefined).map(item => item.before !== undefined ? item
    : { relative: item.relative, before: changes.find(other => other.relative === item.from)?.before ?? '', after: item.after });
}

module.exports = { archiveReport, planArchive, applyChanges, displayChanges, relocate, rewriteLinks };
