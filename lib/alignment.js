'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { git, repo, status } = require('./git');
const { approvedPeers } = require('./workspace');
const { jsonRead, jsonWrite, zonePath, optionalRead, atomicWrite, digest, nonempty, object, walk } = require('./files');
const { wikiDir, wikiSettings, noise } = require('./wiki');
const { awaitsTakeover, formerAddresses } = require('./handover');
const { address, isProjectMarkdown, markdownPaths, frontMatter, indexRecords, dateToday, tier, tierOrder } = require('./records');

const recordPath = file => isProjectMarkdown(file) &&
  !/^(?:inbox|context)\//.test(file) && !/(?:^|\/)README\.md$/i.test(file);
const fileSha = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const itemId = /^([A-Z]+)-(\d{8})-([0-9A-HJKMNP-TV-Z]{4}|\d{3})$/;

function readWorking(zone, file) {
  const target = zonePath(zone, file);
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (!stat) return undefined;
  if (!stat.isFile()) throw new Error('Unexpected file type: ' + file);
  return fs.readFileSync(target, 'utf8');
}

function treePaths(zone, sha) {
  return git(zone, ['ls-tree', '-r', '-z', sha]).stdout.split('\0').filter(Boolean)
    .filter(entry => /^100[67][0-7]{2} blob /.test(entry)).map(entry => entry.slice(entry.indexOf('\t') + 1));
}

function historyPaths(zone, range) {
  const tokens = git(zone, ['log', '--format=%H', '--name-status', '--find-renames', '-z', range, '--']).stdout.split('\0');
  const files = new Set();
  const versions = new Map();
  let sha;
  for (let index = 0; index < tokens.length; index++) {
    const code = tokens[index].trim();
    if (!code) continue;
    if (fileSha.test(code)) { sha = code; continue; }
    if (!/^(?:[AMDTUXB]|[RC]\d+)$/.test(code)) throw new Error('Unexpected Git name status: ' + code);
    let file = tokens[++index];
    files.add(file);
    if (/^[RC]/.test(code)) {
      file = tokens[++index];
      files.add(file);
    }
    if (code !== 'D' && !versions.has(file)) versions.set(file, sha);
  }
  return { files, versions };
}

function committedFiles(zone, refs) {
  if (!refs.size) return new Map();
  const input = [...refs].map(ref => ref + '\0').join('');
  const { stdout } = git(zone, ['cat-file', '--batch', '-z'], { input, encoding: null });
  const files = new Map();
  let offset = 0;
  for (const ref of refs) {
    const headerEnd = stdout.indexOf(10, offset);
    if (headerEnd === -1) throw new Error('Git returned incomplete object data');
    const header = stdout.subarray(offset, headerEnd).toString('utf8');
    const match = /^[0-9a-f]+ blob (\d+)$/.exec(header);
    offset = headerEnd + 1;
    if (!match) {
      if (!header.endsWith(' missing')) throw new Error('Expected a Git blob for ' + ref);
      continue;
    }
    const end = offset + Number(match[1]);
    if (stdout[end] !== 10) throw new Error('Git returned incomplete blob bytes');
    files.set(ref, stdout.toString('utf8', offset, end));
    offset = end + 1;
  }
  return files;
}

function lastVersion(zone, sha, file) {
  return git(zone, ['log', '-1', '--format=%H', '--diff-filter=d', sha, '--', file]).stdout.trim();
}

function recordData(bytes) {
  if (bytes === undefined) return null;
  const entry = frontMatter(bytes);
  return entry && typeof entry.data.id === 'string' && itemId.test(entry.data.id) ? entry : null;
}

function countDays(zone) {
  const dates = [...indexRecords(zone).values()].flat()
    .filter(item => item.data.kind === 'session' && /^\d{4}-\d{2}-\d{2}$/.test(item.data.created)).map(item => item.data.created).sort();
  return dates.length ? Math.max(0, Math.floor((Date.parse(dateToday()) - Date.parse(dates.at(-1))) / 86400000)) : null;
}

function rank(item, active, terms) {
  const data = item.data;
  const overlap = (key, other) => Array.isArray(data[key]) && Array.isArray(other[key]) && data[key].some(value => other[key].includes(value));
  const feature = nonempty(data.feature) && data.feature !== 'unknown' && data.feature === active.feature;
  const release = nonempty(data.release) && data.release !== 'unknown' && data.release === active.release;
  const text = (data.title + '\n' + item.body).toLowerCase();
  // A related link is a direct match on its own; it must not depend on the active record having an ID.
  const direct = (typeof active.id === 'string' && text.includes(active.id.toLowerCase())) ||
    (active.related ?? []).includes(data.id) || (active.related ?? []).includes(item.handle + ':' + data.id);
  const matchedTerms = terms.filter(term => text.includes(term)).length;
  return direct || overlap('work_items', active) ? 400 + matchedTerms
    : feature && release ? 300 + matchedTerms
    : overlap('topics', active) ? 200 + matchedTerms
    : feature || matchedTerms ? 100 + matchedTerms : 0;
}

function readSeen(zone) {
  const file = zonePath(zone, 'context/peers-seen.json');
  const bytes = fs.readFileSync(file, 'utf8');
  const seen = jsonRead(bytes);
  if (seen?.schema_version !== 1 || !object(seen.peers)) throw new Error('Invalid context/peers-seen.json');
  const valid = cursor => object(cursor) && (!cursor.seen || fileSha.test(cursor.seen)) &&
    (cursor.order === undefined || Number.isInteger(cursor.order)) &&
    (cursor.wip === undefined || (Array.isArray(cursor.wip) && cursor.wip.every(nonempty))) &&
    (!cursor.pending || (object(cursor.pending) && fileSha.test(cursor.pending.head) &&
      Array.isArray(cursor.pending.reviewed) && cursor.pending.reviewed.every(nonempty)));
  for (const [handle, entry] of Object.entries(seen.peers)) {
    if (!object(entry) || !(object(entry.topics) ? Object.values(entry.topics).every(valid) : valid(entry))) {
      throw new Error('Invalid peer cursor for ' + handle);
    }
  }
  return { file, seen, bytes };
}

// Each topic keeps its own cursor: an acknowledgement covers only the records that matched that topic, so a
// shared cursor would move past changes, including deletions, that another topic filtered out.
const topicLimit = 50;

function topicCursors(entry) {
  if (object(entry.topics)) return entry.topics;
  // A cursor from an earlier build holds one completed scan under `topic` (or the scan without a topic) and
  // possibly one scan in progress under `pending.topic`. Its WIP keys belong to the latest write, the pending scan.
  if (!entry.seen && !entry.pending) return {};
  const { seen, topic = '', wip, pending } = entry;
  const cursors = {};
  if (seen && (!pending || (pending.topic ?? topic) !== topic)) cursors[topic] = { seen, ...(!pending && wip ? { wip } : {}) };
  if (pending) cursors[pending.topic ?? topic] = { ...(seen ? { seen } : {}), ...(wip ? { wip } : {}), pending };
  return cursors;
}

function cursorFor(entry, topic) {
  const cursors = topicCursors(entry);
  if (Object.hasOwn(cursors, topic)) return { previous: { ...cursors[topic], topic }, topicChanged: false };
  // A new topic re-ranks every current record. The most recent cursor of another topic still bounds the
  // history that a full scan adds for deletions and moves.
  const latest = Object.values(cursors).filter(cursor => cursor.seen).sort((a, b) => (b.order ?? 0) - (a.order ?? 0))[0];
  return { previous: { seen: latest?.seen, topic: null }, topicChanged: true };
}

function saveCursor(entry, topic, cursor) {
  const cursors = { ...topicCursors(entry) };
  const { order, ...existing } = cursors[topic] ?? {};
  if (JSON.stringify(existing) !== JSON.stringify(cursor)) {
    cursors[topic] = { ...cursor, order: Math.max(0, ...Object.values(cursors).map(item => item.order ?? 0)) + 1 };
  }
  const kept = Object.entries(cursors).sort(([, a], [, b]) => (b.order ?? 0) - (a.order ?? 0)).slice(0, topicLimit);
  return { topics: Object.fromEntries(kept) };
}

// After a takeover the same record has a new address. If this zone already reviewed the original for the topic and
// the text did not change, the copy counts as covered instead of coming up again.
function reviewedOriginals(cursor, approved, topic) {
  const known = new Map();
  const load = handle => {
    if (known.has(handle)) return known.get(handle);
    const bodies = new Map();
    known.set(handle, bodies);
    const entry = Object.hasOwn(cursor.seen.peers, handle) ? cursor.seen.peers[handle] : undefined;
    const seen = entry && Object.hasOwn(topicCursors(entry), topic) ? topicCursors(entry)[topic] : undefined;
    if (!seen?.seen || seen.pending || !Object.hasOwn(approved, handle)) return bodies;
    try {
      const zone = approved[handle];
      const head = repo(zone);
      const changed = new Set(status(zone).flatMap(item => [item.path, item.from].filter(Boolean)));
      for (const file of git(zone, ['diff', '--name-only', '--no-renames', '--no-ext-diff', '-z', seen.seen, head]).stdout.split('\0')) changed.add(file);
      for (const [id, entries] of indexRecords(zone)) if (entries.length === 1 && !changed.has(entries[0].path)) bodies.set(id, entries[0]);
    } catch { /* unreadable history: show the record again */ }
    return bodies;
  };
  return versions => {
    if (versions.length !== 1 || versions[0].type !== 'commit') return false;
    const ref = address.exec(formerAddresses(versions[0].data).at(-1) ?? '');
    const original = ref && load(ref[1]).get(ref[2]);
    return Boolean(original) && original.body === versions[0].body && original.data.status === versions[0].data.status;
  };
}

function readPeer(handle, zone, previous, active, terms, topic, topicChanged, reviewedBefore) {
  const coverage = { handle, mode: 'unknown', pending: 0, warnings: [] };
  const candidates = new Map();
  let currentHead;
  let head;
  let completeHistory = false;
  const resume = previous.pending?.topic === topic ? previous.pending : undefined;
  let committedPaths = new Set();
  let allAtHead = new Set();
  let changes;
  let mode;
  let versions;
  let nextHead;
  let blobs;
  const touched = new Map();
  try {
    currentHead = repo(zone);
    if (!currentHead) throw new Error('Peer has no initial commit');
    head = resume?.head ?? currentHead;
    if (!git(zone, ['cat-file', '-e', head + '^{commit}'], { allow: [1, 128] }).status) {
      const base = previous.seen;
      const ancestor = base && git(zone, ['merge-base', '--is-ancestor', base, head], { allow: [1, 128] }).status === 0;
      const full = resume ? resume.mode === 'full' : !ancestor || topicChanged;
      mode = full ? 'full' : 'incremental';
      allAtHead = new Set(treePaths(zone, head).filter(recordPath));
      if (full) {
        const index = readWorking(zone, 'context/INDEX.md');
        if (!index) throw new Error('Missing peer INDEX for full coverage');
        const registers = [...index.matchAll(/\]\(\.\.\/([^\s)]+\/README\.md)\)/g)].map(match => match[1]);
        for (const register of registers.filter(isProjectMarkdown)) {
          if (!readWorking(zone, register)) throw new Error('Missing peer register: ' + register);
        }
        coverage.index = 'context/INDEX.md';
        committedPaths = new Set(allAtHead);
        // A topic change still needs deletions and moves since a valid cursor.
        if (ancestor && base !== head) {
          for (const file of historyPaths(zone, base + '..' + head).files) committedPaths.add(file);
        }
      } else if (base !== head) {
        committedPaths = historyPaths(zone, base + '..' + head).files;
      }
      changes = status(zone).filter(item => recordPath(item.path) || (item.from && recordPath(item.from)));
      nextHead = currentHead !== head ? new Set(treePaths(zone, currentHead).filter(recordPath)) : allAtHead;
      for (const change of changes) {
        if (recordPath(change.path)) touched.set(change.path, change);
        if (change.from && recordPath(change.from)) touched.set(change.from, change);
      }
      versions = committedPaths.size || touched.size ? historyPaths(zone, head).versions : new Map();
      const refs = new Set();
      for (const file of new Set([...committedPaths, ...touched.keys()])) {
        if (!recordPath(file)) continue;
        if (committedPaths.has(file) || allAtHead.has(file)) {
          const rev = versions.get(file) ?? (allAtHead.has(file) ? head : null);
          if (rev) refs.add(rev + ':' + file);
        }
        if (touched.has(file) && nextHead.has(file)) refs.add(currentHead + ':' + file);
      }
      blobs = committedFiles(zone, refs);
      completeHistory = true;
    } else {
      throw new Error('A pending snapshot is no longer available. Inspect the peer history and remove the pending cursor to restart full coverage.');
    }
  } catch (error) {
    coverage.warnings.push(error.message);
  }

  const add = (entry, type, info) => {
    if (!entry) return;
    const id = entry.data.id;
    const saved = candidates.get(id) ?? { id, handle, versions: [] };
    saved.versions.push({ ...entry, ...info, type });
    candidates.set(id, saved);
  };
  const read = (file, operation) => {
    try { operation(); } catch (error) {
      coverage.warnings.push(file + ': ' + error.message);
      completeHistory = false;
    }
  };

  if (completeHistory) {
    for (const file of new Set([...committedPaths, ...touched.keys()])) {
      if (!recordPath(file)) continue;
      read(file, () => {
        const changed = touched.has(file);
        const wasInSnapshot = allAtHead.has(file);
        if (committedPaths.has(file) || (changed && wasInSnapshot)) {
          const rev = versions.get(file) ?? (wasInSnapshot ? head : null);
          if (rev) {
            const bytes = blobs.get(rev + ':' + file);
            if (bytes === undefined) throw new Error('Git blob unavailable at ' + rev);
            const doc = recordData(bytes);
            add(doc, wasInSnapshot ? 'commit' : 'deleted', { path: file, revision: rev });
          }
        }
        if (changed) {
          const work = readWorking(zone, file);
          const baseline = blobs.get(currentHead + ':' + file);
          if (nextHead.has(file) && baseline === undefined) throw new Error('Git blob unavailable at ' + currentHead);
          if (work !== undefined && work !== baseline) add(recordData(work), 'wip', { path: file, revision: 'wip' });
          else if (work === undefined && baseline !== undefined) {
            const rev = lastVersion(zone, currentHead, file) || currentHead;
            add(recordData(baseline), 'deletion-wip', { path: file, revision: rev });
          }
        }
      });
    }
  } else {
    for (const file of tryMarkdown(zone, coverage)) {
      if (recordPath(file)) read(file, () => add(recordData(readWorking(zone, file)), 'unknown', { path: file, revision: 'unknown' }));
    }
  }

  const reviewed = new Set(resume?.reviewed ?? []);
  const priorWip = previous.topic === topic ? new Set(previous.wip ?? []) : new Set();
  const currentWip = new Set();
  const all = [];
  // With an active topic, a record that matches no key, reference or term counts as covered without
  // being shown. Otherwise a topic change would page every peer record through the model.
  const filtered = Boolean(topic);
  let unmatched = 0;
  let inherited = 0;
  for (const candidate of candidates.values()) {
    if (candidate.versions.some(item => item.type === 'commit')) {
      candidate.versions = candidate.versions.filter(item => item.type !== 'deleted' || !candidate.versions.some(other => other.type === 'commit' && other.data.id === item.data.id));
    }
    const working = candidate.versions.filter(item => ['wip', 'deletion-wip'].includes(item.type));
    const key = digest(JSON.stringify(candidate.versions));
    const wip = working.length ? digest(JSON.stringify(working)) : null;
    if (wip) currentWip.add(wip);
    const scored = Math.max(...candidate.versions.map(item => rank({ ...item, handle }, active, terms)));
    if (reviewed.has(key) || (head === previous.seen && !topicChanged && wip && priorWip.has(wip))) continue;
    if (filtered && scored === 0) { unmatched++; continue; }
    if (reviewedBefore(candidate.versions)) { inherited++; continue; }
    // Current records page before finished, retired and archived ones; those stay in coverage but come second.
    const level = candidate.versions.map(item => tier(item.path, item.data)).sort((a, b) => tierOrder[a] - tierOrder[b])[0];
    all.push({ ...candidate, key, wip, priority: scored, tier: level });
  }
  if (repoChanged(zone, currentHead)) {
    coverage.warnings.push('HEAD changed while reading; repeat this scan before acknowledging coverage.');
    completeHistory = false;
  }
  coverage.mode = completeHistory ? mode : 'unknown';
  coverage.unmatched = unmatched;
  if (inherited) coverage.reviewed_before_takeover = inherited;
  coverage.head = head;
  coverage.observed_head = currentHead;
  coverage.warnings = [...new Set(coverage.warnings)];
  return { coverage, all, completeHistory, currentWip, previous, resume };
}

function tryMarkdown(zone, coverage) {
  try { return markdownPaths(zone); } catch (error) {
    coverage.warnings.push(error.message);
    return [];
  }
}

function repoChanged(zone, original) {
  if (!original) return false;
  try { return repo(zone) !== original; } catch { return true; }
}

// Teammates on the team, and people who left while nobody has taken over their records yet.
function currentPeer(context, handle) {
  const member = context.manifest.members.find(item => item.handle === handle);
  return member.state !== 'archived' || awaitsTakeover(context.root, context.manifest, member);
}

function alignment(context, options) {
  const { zone } = context;
  const approved = approvedPeers(context, options.state);
  const active = options.active ?? {};
  const terms = [...new Set([...(options.terms ?? []), ...(active.topics ?? [])].map(term => term.trim().toLowerCase()).filter(Boolean))];
  const topic = Object.keys(active).length || terms.length ? digest(JSON.stringify([active, terms])) : '';
  const budget = options.limit ?? 10;
  if (!Number.isInteger(budget) || budget < 1 || budget > 10) throw new Error('Scan limit must be between 1 and 10');
  const handles = options.handles?.length ? [...new Set(options.handles)] : Object.keys(approved).filter(handle =>
    currentPeer(context, handle));
  for (const handle of handles) if (!Object.hasOwn(approved, handle)) throw new Error('Peer is missing from the approved device map: ' + handle);
  const cursor = readSeen(zone);
  const reviewedBefore = reviewedOriginals(cursor, approved, topic);
  const peers = handles.map(handle => {
    const entry = Object.hasOwn(cursor.seen.peers, handle) ? cursor.seen.peers[handle] : {};
    const { previous, topicChanged } = cursorFor(entry, topic);
    return { ...readPeer(handle, approved[handle], previous, active, terms, topic, topicChanged, reviewedBefore), entry };
  });
  const ordered = peers.flatMap(peer => peer.all).sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || b.priority - a.priority ||
    a.handle.localeCompare(b.handle) || a.versions[0].path.localeCompare(b.versions[0].path) || a.id.localeCompare(b.id));
  const records = ordered.slice(0, budget);
  const remaining = ordered.slice(budget);
  const next = { schema_version: 1, peers: { ...cursor.seen.peers } };
  for (const peer of peers) {
    const { coverage, previous, resume, completeHistory, entry } = peer;
    const page = records.filter(record => record.handle === coverage.handle);
    coverage.pending = remaining.filter(record => record.handle === coverage.handle).length;
    coverage.last_path = page.at(-1)?.versions[0].path ?? resume?.last_path ?? null;
    if (!completeHistory || (coverage.pending && !page.length)) continue;
    const wip = [...new Set([...(previous.topic === topic ? previous.wip ?? [] : []), ...page.map(item => item.wip).filter(Boolean)])]
      .filter(key => peer.currentWip.has(key));
    next.peers[coverage.handle] = saveCursor(entry, topic, !coverage.pending ? { seen: coverage.head, wip } : {
      ...(previous.seen ? { seen: previous.seen } : {}), wip, pending: {
        head: coverage.head, mode: coverage.mode, topic,
        reviewed: [...new Set([...(resume?.reviewed ?? []), ...page.map(item => item.key)])],
        last_path: coverage.last_path,
      },
    });
  }
  const payload = { scanned_at: new Date().toISOString(), days_since_session: countDays(zone), records, coverage: peers.map(item => item.coverage) };
  const id = digest(JSON.stringify([cursor.bytes, next, records, payload.coverage]));
  if (options.ack !== undefined) {
    if (id !== options.ack) throw new Error('Scan or cursor changed. Review the current page before acknowledging it.');
    if (fs.readFileSync(cursor.file, 'utf8') !== cursor.bytes) throw new Error('Cursor changed concurrently. Scan again.');
    if (JSON.stringify(next) !== JSON.stringify(cursor.seen)) atomicWrite(cursor.file, jsonWrite(next));
  }
  return { ...payload, id, acknowledged: options.ack !== undefined };
}

// Lines that contain a search term, with their heading. extra marks one more line as a hit.
function matchLines(lines, terms, extra = -1) {
  const hits = [];
  let score = 0;
  let heading;
  for (const [i, line] of lines.entries()) {
    if (/^#{1,6} /.test(line)) heading = line.replace(/^#+ /, '');
    const lineScore = terms.filter(term => line.toLowerCase().includes(term.toLowerCase())).length + Number(i === extra);
    if (!lineScore) continue;
    score += lineScore;
    if (hits.length < 5) hits.push({ line: i + 1, heading, quote: line });
  }
  return { score, hits };
}

// Wiki pages and source texts are reported apart from the members' records, so reference text never crowds them out.
function searchWiki(root, terms, limit) {
  const results = [];
  const warnings = [];
  const knowledge = zonePath(root, wikiDir);
  if (!fs.existsSync(knowledge)) return { results, remaining: 0, warnings: ['The folder ' + wikiDir + '/ is not on this computer yet'] };
  for (const part of ['wiki', 'sources']) {
    if (!fs.existsSync(path.join(knowledge, part))) continue;
    for (const file of walk(zonePath(knowledge, part), { skip: noise })) {
      if (!file.endsWith('.md') || ['index.md', 'log.md', 'README.md'].includes(file)) continue;
      const relative = part + '/' + file;
      try {
        const text = fs.readFileSync(zonePath(knowledge, relative), 'utf8');
        const { score, hits } = matchLines(text.split(/\r?\n/), terms);
        if (!score) continue;
        const data = frontMatter(text)?.data;
        results.push({ type: part === 'wiki' ? 'page' : 'source', path: wikiDir + '/' + relative, id: data?.id, title: data?.title,
          status: data?.status, class: data?.class, score, hits });
      } catch (error) { warnings.push(relative + ': ' + error.message); }
    }
  }
  results.sort((a, b) => a.type.localeCompare(b.type) || b.score - a.score || a.path.localeCompare(b.path));
  return { results: results.slice(0, limit), remaining: Math.max(0, results.length - limit), warnings };
}

function search(context, { terms, state, handles = [], limit = 10 }) {
  if (!terms?.length || terms.some(term => !term.trim())) throw new Error('Supply terms or a stable handle:ID');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Search limit must be between 1 and 100');
  const peers = approvedPeers(context, state);
  const zones = { [context.member.handle]: context.zone, ...peers };
  for (const handle of handles) if (!Object.hasOwn(zones, handle)) throw new Error('Handle is missing from the approved device map: ' + handle);
  const findings = [];
  const coverage = [];
  for (const [handle, zone] of Object.entries(zones)) {
    if (handles.length && !handles.includes(handle)) continue;
    const report = { handle, warnings: [] };
    const current = currentPeer(context, handle);
    coverage.push(report);
    let head;
    let changed = new Set();
    try {
      head = repo(zone);
      if (head) changed = new Set(status(zone).flatMap(item => [item.path, item.from].filter(Boolean)));
    } catch (error) { report.warnings.push(error.message); }
    for (const file of tryMarkdown(zone, report)) {
      try {
        const bytes = readWorking(zone, file);
        const entry = recordData(bytes);
        const addressed = entry ? handle + ':' + entry.data.id : '';
        const lines = bytes.split(/\r?\n/);
        const addressMatch = terms.some(term => term.toLowerCase() === addressed.toLowerCase());
        const idLine = addressMatch ? lines.findIndex(line => line.includes(JSON.stringify(entry.data.id))) : -1;
        const found = matchLines(lines, terms, idLine);
        const { hits } = found;
        const score = found.score + (addressMatch && idLine === -1 ? 1 : 0);
        if (score) {
          const version = head ? changed.has(file) ? 'wip' : lastVersion(zone, head, file) || 'unknown' : 'unknown';
          findings.push({ handle, path: file, id: entry?.data.id, title: entry?.data.title, owner: entry?.data.owner,
            status: entry?.data.status, tier: current ? tier(file, entry?.data) : 'archived', revision: version, score, hits });
        }
      } catch (error) { report.warnings.push(file + ': ' + error.message); }
    }
  }
  // Archived and retired records are history: they rank after current ones and are labelled with their tier.
  findings.sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || b.score - a.score || a.path.localeCompare(b.path));
  return { scanned_at: new Date().toISOString(), results: findings.slice(0, limit), remaining: Math.max(0, findings.length - limit), coverage,
    ...(wikiSettings(context.manifest) && !handles.length ? { wiki: searchWiki(context.root, terms, limit) } : {}) };
}

module.exports = { alignment, search };
