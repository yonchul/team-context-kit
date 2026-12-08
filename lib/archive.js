'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { zonePath, optionalRead, atomicWrite, writeNew, nonempty } = require('./files');
const {
  definitions, address, idPattern, idText, indexRecords, markdownPaths, isProjectMarkdown, withoutFences, splitFrontMatter,
  frontMatter, renderRecord, dateToday, dateValid, tier, retired, closed, holdsCurrentWork,
} = require('./records');
const { status } = require('./git');

const msPerDay = 24 * 60 * 60 * 1000;
const daysBetween = (date, today) => dateValid(date) ? Math.floor((Date.parse(today) - Date.parse(date)) / msPerDay) : null;
const sessionKinds = new Set(['session', 'meeting']);
const mention = new RegExp('(?<![\\w-])(?:([a-z0-9]+(?:-[a-z0-9]+)*):)?(' + idText + ')(?![\\w-])', 'g');
const inlineLink = /(\]\(\s*)(<[^>]+>|[^\s)]+)(?=(?:\s+["'][^"']*["'])?\s*\))/g;
const referenceLink = /^(\s*\[[^\]]+\]:\s*)(<[^>]+>|\S+)/;
const wikiLink = /\[\[([^\]|]+)((?:\|[^\]]*)?)\]\]/g;

// IDs of this zone's records that a text mentions, either bare or addressed with the owner's handle.
function mentions(text, handle) {
  const ids = new Set();
  for (const match of text.matchAll(mention)) if (!match[1] || match[1] === handle) ids.add(match[2]);
  return ids;
}

const supersedes = (data, id, handle) => Array.isArray(data.supersedes) &&
  data.supersedes.some(ref => ref === id || ref === handle + ':' + id);

// Apply fn to each body line the checker reads for links: front matter, code blocks and quotations stay as they are.
function eachLinkLine(text, fn) {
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
  return header + body.split('\n').map((line, i) => masked[i] !== line || /^ {0,3}>/.test(line) ? line : fn(line)).join('\n');
}

const hex = character => [...Buffer.from(character)].map(byte => '%' + byte.toString(16).toUpperCase().padStart(2, '0')).join('');
const markdownUnsafe = wrapped => wrapped ? /[%#<>]/g : /[%#\s()<>]/g;
const wikiUnsafe = /[%#|[\]]/g;
// Encode each path segment separately from the anchor: fully when the original link was percent-encoded,
// otherwise only the characters that would start an anchor or end the link.
function encodePath(value, { full, unsafe }) {
  return value.split('/').map(segment => full ? encodeURIComponent(segment).replace(/[()]/g, hex) : segment.replace(unsafe, hex)).join('/');
}

function splitTarget(raw) {
  const wrapped = raw.startsWith('<') && raw.endsWith('>');
  const value = wrapped ? raw.slice(1, -1) : raw;
  const hash = value.indexOf('#');
  const rawPath = hash === -1 ? value : value.slice(0, hash);
  let decoded;
  try { decoded = decodeURIComponent(rawPath); } catch { decoded = null; }
  return { wrapped, rawPath, decoded, anchor: hash === -1 ? '' : value.slice(hash) };
}

// The zone path a Markdown link points to, or null for external, absolute and anchor-only links.
function markdownTarget(raw, file) {
  const { rawPath, decoded } = splitTarget(raw);
  if (!decoded || /^[a-z][a-z0-9+.-]*:/i.test(rawPath) || rawPath.startsWith('/')) return null;
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), decoded)).replace(/\/$/, '');
  return resolved === '..' || resolved.startsWith('../') ? null : resolved;
}

// How the checker resolves an Obsidian link: relative to the note, from the zone root, or by a unique path suffix.
function wikiTarget(target, file, paths) {
  let decoded;
  try { decoded = decodeURIComponent(target); } catch { return null; }
  if (!decoded || address.test(decoded) || idPattern.test(decoded)) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(file), decoded));
  const options = [base, base + '.md', decoded, decoded + '.md',
    ...[...paths].filter(item => item.endsWith('/' + decoded) || item.endsWith('/' + decoded + '.md'))];
  const found = [...new Set(options)].filter(item => paths.has(item));
  if (found.length !== 1) return null;
  const style = found[0] === base || found[0] === base + '.md' ? 'relative' : found[0] === decoded || found[0] === decoded + '.md' ? 'root' : 'suffix';
  return { path: found[0], style, extension: found[0].endsWith('.md') && !decoded.endsWith('.md') ? false : true, decoded };
}

// Zone paths that a text links to through Markdown or Obsidian links.
function linkedPaths(text, file, paths) {
  const found = new Set();
  eachLinkLine(text, line => {
    for (const match of line.matchAll(inlineLink)) found.add(markdownTarget(match[2], file));
    const reference = referenceLink.exec(line);
    if (reference) found.add(markdownTarget(reference[2], file));
    for (const match of line.matchAll(wikiLink)) found.add(wikiTarget(match[1].split('#')[0], file, paths)?.path);
    return line;
  });
  found.delete(null);
  found.delete(undefined);
  return found;
}

// Which records a lifecycle archive may move, which are held back by current work, and which need an owner review.
function analyze(context, { today = dateToday(), olderThan = 90, reviewAfter = 365 } = {}) {
  if (!dateValid(today)) throw new Error('Expected today as YYYY-MM-DD');
  for (const [label, value] of [['older-than', olderThan], ['review-after', reviewAfter]]) {
    if (!Number.isInteger(value) || value < 0) throw new Error('--' + label + ' must be a whole number of days');
  }
  const { zone, member } = context;
  const index = indexRecords(zone);
  const records = [...index.values()].flat();
  const paths = new Set(markdownPaths(zone));
  const byPath = new Map(records.map(record => [record.path, record.data.id]));
  const working = new Set(status(zone).flatMap(item => [item.path, item.from].filter(Boolean)));
  // Current work keeps a record out of the archive: current records and the context files, by ID or by link.
  const holders = new Map();
  const hold = (id, by) => holders.set(id, [...new Set([...(holders.get(id) ?? []), by])]);
  const cited = new Set();
  const references = (text, file) => new Set([...mentions(text, member.handle),
    ...[...linkedPaths(text, file, paths)].map(item => byPath.get(item)).filter(Boolean)]);
  for (const record of records) {
    if (record.path.startsWith('archive/')) continue;
    const ids = references(JSON.stringify(record.data) + '\n' + record.body, record.path);
    ids.delete(record.data.id);
    for (const id of ids) {
      if (supersedes(record.data, id, member.handle)) continue;
      cited.add(id);
      if (tier(record.path, record.data) === 'active') hold(id, record.data.id);
    }
  }
  for (const file of [...paths].filter(item => item.startsWith('context/'))) {
    for (const id of references(fs.readFileSync(zonePath(zone, file), 'utf8'), file)) hold(id, file);
  }
  const latestSession = records.filter(item => item.data.kind === 'session' && !item.path.startsWith('archive/') && dateValid(item.data.created))
    .map(item => item.data.created).sort().at(-1);
  const isLatestSession = data => data.kind === 'session' && data.created === latestSession;
  // Why a record in place can move at all; the report adds waiting periods, explicit IDs skip them.
  const eligible = ({ data }) => {
    if (retired.has(data.status) || closed.has(data.status)) return null;
    if (sessionKinds.has(data.kind)) return isLatestSession(data) ? 'the latest session is the current handoff' : null;
    if (data.kind === 'source' && data.status === 'captured') return cited.has(data.id) ? 'a record in place cites this source' : null;
    return 'status ' + data.status + ' is current; archive it once it is superseded, withdrawn or finished';
  };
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
      if (holdsCurrentWork(data)) report.restore.push({ ...entry(record), reason: 'status ' + data.status + ' is current work' });
      continue;
    }
    const sinceUpdate = daysBetween(data.updated, today);
    const sinceCreated = daysBetween(data.created, today);
    let reason;
    if (eligible(record) === null) {
      if (retired.has(data.status)) reason = 'final status ' + data.status;
      else if (closed.has(data.status)) reason = sinceUpdate !== null && sinceUpdate >= olderThan ? data.status + ' ' + sinceUpdate + ' days ago' : undefined;
      else if (sessionKinds.has(data.kind)) reason = sinceCreated !== null && sinceCreated >= olderThan ? data.kind + ' from ' + sinceCreated + ' days ago' : undefined;
      else reason = sinceUpdate !== null && sinceUpdate >= olderThan ? 'source no current record cites' : undefined;
    }
    if (reason) {
      const { reasons, by } = blockers(record);
      if (reasons.length) report.blocked.push({ ...entry(record), reason: reasons.join('; '), by });
      else report.candidates.push({ ...entry(record), reason });
      continue;
    }
    // Age alone never archives a record. It asks the owner to confirm the record still applies.
    if (holdsCurrentWork(data)) {
      const reviewed = dateValid(data.last_reviewed) ? data.last_reviewed : data.updated;
      const days = daysBetween(reviewed, today);
      if (days !== null && days >= reviewAfter) report.review_due.push({ ...entry(record), last_reviewed: reviewed, days });
    }
  }
  return { report, index, blockers, eligible };
}

function archiveReport(context, options) {
  return analyze(context, options).report;
}

function rewriteTarget(raw, fileOld, fileNew, mapping) {
  const resolved = markdownTarget(raw, fileOld);
  if (resolved === null) return raw;
  const { wrapped, rawPath, decoded, anchor } = splitTarget(raw);
  const target = mapping.get(resolved) ?? resolved;
  if (target === resolved && fileOld === fileNew) return raw;
  let next = path.posix.relative(path.posix.dirname(fileNew), target) || path.posix.basename(target);
  if (decoded.endsWith('/')) next += '/';
  if (next === decoded) return raw;
  const encoded = encodePath(next, { full: rawPath !== decoded, unsafe: markdownUnsafe(wrapped) });
  return wrapped ? '<' + encoded + anchor + '>' : encoded + anchor;
}

// Rewrite an Obsidian link in the style it was written, keeping the heading and the display text.
function rewriteWiki(inner, fileOld, fileNew, mapping, paths) {
  const hash = inner.indexOf('#');
  const target = hash === -1 ? inner : inner.slice(0, hash);
  const anchor = hash === -1 ? '' : inner.slice(hash);
  const found = wikiTarget(target, fileOld, paths);
  if (!found) return inner;
  const moved = mapping.get(found.path) ?? found.path;
  const plain = value => found.extension ? value : value.replace(/\.md$/i, '');
  if (moved === found.path && fileOld === fileNew) return inner;
  let next;
  // The checker rejects Obsidian paths that climb with ../, so such a link switches to the zone-root form.
  const relative = path.posix.relative(path.posix.dirname(fileNew), moved) || path.posix.basename(moved);
  if (found.style === 'relative') next = plain(relative.startsWith('../') ? moved : relative);
  else if (moved === found.path) return inner;
  else if (found.style === 'root') next = plain(moved);
  else next = moved.endsWith('/' + found.decoded) || moved.endsWith('/' + found.decoded + '.md') ? found.decoded : plain(moved);
  if (next === found.decoded) return inner;
  return encodePath(next, { full: target !== found.decoded, unsafe: wikiUnsafe }) + anchor;
}

// Rewrite relative Markdown and Obsidian links after records move. Quotations and code blocks keep their exact bytes.
function rewriteLinks(text, fileOld, fileNew, mapping, paths = new Set()) {
  const fix = target => rewriteTarget(target, fileOld, fileNew, mapping);
  return eachLinkLine(text, line => line
    .replace(inlineLink, (all, before, target) => before + fix(target))
    .replace(referenceLink, (all, before, target) => before + fix(target))
    .replace(wikiLink, (all, inner, alias) => '[[' + rewriteWiki(inner, fileOld, fileNew, mapping, paths) + alias + ']]'));
}

const registerOf = relative => relative.split('/')[0] + '/README.md';
// Register rows may be written with or without spaces around the cells.
const rowPattern = id => new RegExp('^\\|\\s*\\[' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\][^\\n]*(?:\\n|$)', 'gm');

function registerRow(data, relative) {
  const link = encodePath(path.posix.relative(path.posix.dirname(registerOf(relative)), relative), { full: false, unsafe: markdownUnsafe(false) });
  return '| [' + data.id + '](' + link + ') | ' + String(data.title).replace(/[\r\n|]/g, ' ') + ' | ' + data.status + ' |';
}

// File changes that move records, keep their register rows and update every relative link in the zone.
function relocate(zone, moves) {
  const mapping = new Map(moves.map(move => [move.from, move.to]));
  const paths = new Set(markdownPaths(zone));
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
    to.after = to.after.replace(rowPattern(data.id), '').trimEnd() + '\n' + registerRow(data, move.to) + '\n';
  }
  const moved = new Set(mapping.keys());
  for (const file of new Set([...paths, 'README.md', 'CHANGELOG.md', ...texts.keys()])) {
    if (moved.has(file)) continue;
    const item = entry(file);
    if (item.after !== undefined) item.after = rewriteLinks(item.after, file, file, mapping, paths);
  }
  const changes = [];
  for (const [relative, { before, after }] of texts) {
    if (before !== after) changes.push({ relative, before, after });
  }
  for (const move of moves) {
    changes.push({ relative: move.to, before: undefined, after: rewriteLinks(move.text, move.from, move.to, mapping, paths), from: move.from });
    changes.push({ relative: move.from, before: fs.readFileSync(zonePath(zone, move.from), 'utf8'), after: undefined });
  }
  return changes;
}

function planArchive(context, { ids, restore = false, today = dateToday(), olderThan, reviewAfter } = {}) {
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => idPattern.test(id))) throw new Error('Supply record IDs with --id');
  const { zone } = context;
  const { index, blockers, eligible } = analyze(context, { today, olderThan, reviewAfter });
  const moves = [];
  const targets = new Set();
  for (const id of new Set(ids)) {
    const entries = index.get(id) ?? [];
    if (entries.length !== 1) throw new Error(entries.length ? 'Ambiguous ' + id + ' at ' + entries.map(item => item.path).join(', ') : 'No record ' + id + ' in this zone');
    const record = entries[0];
    const prefix = idPattern.exec(id)[1];
    const data = { ...record.data };
    let to;
    if (!restore) {
      if (record.path.startsWith('archive/')) throw new Error(id + ' is already archived');
      // The same rule as the report: an explicit ID only skips the waiting period.
      const refusal = eligible(record);
      if (refusal) throw new Error(id + ' cannot be archived: ' + refusal);
      const { reasons, by } = blockers(record);
      if (reasons.length) throw new Error(id + ' cannot be archived: ' + reasons.join('; ') + (by.length ? ' (' + by.join(', ') + ')' : ''));
      to = 'archive/' + path.posix.basename(record.path);
      Object.assign(data, { updated: today, archived_at: today, archived_from: record.path });
    } else {
      if (!record.path.startsWith('archive/')) throw new Error(id + ' is not archived');
      if (blockers(record).reasons.some(reason => reason.startsWith('uncommitted'))) throw new Error(id + ' has uncommitted changes; save or set them aside first');
      const section = definitions[prefix]?.[0];
      if (!section) throw new Error('Unknown record kind for ' + id);
      const former = data.archived_from;
      to = nonempty(former) && former.split('/')[0] === section && isProjectMarkdown(former) &&
        path.posix.basename(former) === path.posix.basename(record.path) ? former : section + '/' + path.posix.basename(record.path);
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

module.exports = { archiveReport, planArchive, applyChanges, displayChanges, relocate, rewriteLinks, eachLinkLine, registerOf, registerRow };
