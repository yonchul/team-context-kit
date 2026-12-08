'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { zonePath, optionalRead, atomicWrite, writeNew, jsonWrite, object } = require('./files');
const { memberAt, memberRelative } = require('./model');
const {
  definitions, address, idPattern, idText, isRecord, markdownPaths, frontMatter, indexRecords, renderRecord, freeId, dateToday, tier, holdsCurrentWork,
} = require('./records');
const { rewriteLinks, eachLinkLine, registerOf, registerRow } = require('./archive');
const { conflictCopies } = require('./check');
const { zoneIdentity } = require('./lifecycle');
const { pathBudget } = require('./workspace');
const { git, status } = require('./git');
const { handoverFiles, pendingTakeovers, formerAddresses } = require('./handover');

const unfinished = new Set(['draft', 'proposed', 'in_review', 'needs_review', 'reported']);
const attachmentsRegister = 'sources/attachments/README.md';
const pairKey = data => Array.isArray(data.records) ? [...data.records].sort().join('|') : undefined;

function readRecord(zone, file) {
  if (!file.endsWith('.md') || !isRecord(file) || file.startsWith('sources/attachments/') || /(?:^|\/)README\.md$/i.test(file)) return null;
  try {
    const entry = frontMatter(fs.readFileSync(zonePath(zone, file), 'utf8'));
    const prefix = entry && typeof entry.data.id === 'string' && idPattern.exec(entry.data.id)?.[1];
    return prefix && Object.hasOwn(definitions, prefix) ? entry : null;
  } catch {
    return null;
  }
}

// Replace IDs that had to change. Addresses with a handle keep naming the archived original, and URLs stay as they are.
function replaceIds(text, ids) {
  if (!ids.size) return text;
  const pattern = new RegExp('https?:\\/\\/[^\\s<>)]+|(?<![\\w:-])' + idText + '(?![\\w-])', 'g');
  return eachLinkLine(text, line => line.replace(pattern, match => ids.get(match) ?? match));
}

// Metadata fields that hold one of the former owner's record IDs, bare or with their handle, point to the copy.
function localData(value, handle, ids, key) {
  if (key === 'records' || key === 'deleted_records' || key === 'taken_over_from') return value;
  if (Array.isArray(value)) return value.map(item => localData(item, handle, ids));
  if (object(value)) return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, localData(item, handle, ids, name)]));
  if (typeof value !== 'string') return value;
  const match = address.exec(value);
  if (match) return match[1] === handle && ids.has(match[2]) ? ids.get(match[2]) : value;
  return ids.get(value) ?? value;
}

// Copy an archived member's records into the successor's own zone. The original stays in the team archive, so
// earlier citations keep working, and each copy names it in taken_over_from.
function planTakeover(context, from, { date = dateToday() } = {}) {
  const { root, manifest, member, zone } = context;
  const former = memberAt(manifest, from);
  const pending = pendingTakeovers(root, manifest, member.handle).find(item => item.from === from);
  if (!pending) throw new Error('There is nothing to take over from ' + former.display_name);
  if (!pending.ready) throw new Error(pending.reason);
  const source = zonePath(root, memberRelative(former));
  const conflicts = new Set(conflictCopies(source));
  const files = handoverFiles(source).filter(file => !conflicts.has(file));
  const own = [...indexRecords(zone).values()].flat();
  const usedIds = new Set(own.map(item => item.data.id));
  const arrived = new Map(own.flatMap(item => formerAddresses(item.data).map(ref => [ref, item])));
  const pairs = new Map(own.filter(item => item.data.kind === 'finding' && pairKey(item.data)).map(item => [pairKey(item.data), item]));
  const report = { from, records: 0, renumbered: [], superseded: [], waiting: [], skills: [], skipped_skills: [], notes: [], left_in_archive: [...conflicts].filter(file => !file.startsWith('.git/')) };
  const mapping = new Map();
  // Every record of the former owner by its old ID, so that references resolve inside the new zone.
  const ids = new Map();
  const taken = new Set();
  const free = file => {
    const { dir, name, ext } = path.posix.parse(file);
    let target = file;
    for (let i = 1; taken.has(target.toLowerCase()) || fs.existsSync(zonePath(zone, target)); i++) {
      target = path.posix.join(dir, name + '-from-' + from + (i > 1 ? '-' + i : '') + ext);
    }
    taken.add(target.toLowerCase());
    return target;
  };
  const copies = [];
  for (const file of files) {
    if (file.startsWith('my-skills/')) continue;
    if (file.startsWith('context/')) {
      const target = 'context/handover-' + from + '/' + file.slice('context/'.length);
      mapping.set(file, target);
      if (!fs.existsSync(zonePath(zone, target))) copies.push({ file, target });
      report.notes.push(target);
      continue;
    }
    const record = readRecord(source, file);
    if (!record) {
      const bytes = fs.readFileSync(zonePath(source, file));
      const same = !taken.has(file.toLowerCase()) && optionalRead(zonePath(zone, file), null)?.equals(bytes);
      const target = same ? file : free(file);
      mapping.set(file, target);
      if (!same) copies.push({ file, target });
      continue;
    }
    const { id } = record.data;
    // Already here: an earlier run copied it, or both people kept a finding for the same two records.
    const present = arrived.get(from + ':' + id) ?? (record.data.kind === 'finding' ? pairs.get(pairKey(record.data)) : undefined);
    if (present) {
      mapping.set(file, present.path);
      ids.set(id, present.data.id);
      continue;
    }
    const [, prefix, stamp] = idPattern.exec(id);
    const nextId = usedIds.has(id) ? freeId(prefix, stamp, usedIds) : id;
    usedIds.add(nextId);
    if (nextId !== id) report.renumbered.push({ from: from + ':' + id, to: nextId });
    if (!ids.has(id)) ids.set(id, nextId);
    const target = free(nextId === id ? file : path.posix.join(path.posix.dirname(file), path.posix.basename(file).replace(id, nextId)));
    mapping.set(file, target);
    copies.push({ file, target, record, id, nextId });
  }
  // What the successor already replaced during the transition. A draft replacement does not retire the original yet.
  const replacedBy = new Map();
  for (const item of own) {
    for (const ref of Array.isArray(item.data.supersedes) ? item.data.supersedes : []) {
      if (typeof ref === 'string' && ref.startsWith(from + ':') && tier('', item.data) !== 'retired') replacedBy.set(ref, [...(replacedBy.get(ref) ?? []), item.data]);
    }
  }
  const paths = new Set(markdownPaths(source));
  const changed = new Map([...ids].filter(([before, after]) => before !== after));
  const writes = [];
  const registers = new Map();
  const register = (file, row) => registers.set(file, [...(registers.get(file) ?? []), row]);
  for (const { file, target, record, id, nextId } of copies) {
    if (!file.endsWith('.md')) {
      writes.push({ relative: target, after: fs.readFileSync(zonePath(source, file)) });
      continue;
    }
    const text = record ? record.body : fs.readFileSync(zonePath(source, file), 'utf8');
    const body = replaceIds(rewriteLinks(text, file, target, mapping, paths), changed);
    if (!record) {
      writes.push({ relative: target, after: body });
      continue;
    }
    const data = localData(record.data, from, ids);
    data.id = nextId;
    data.taken_over_from = [...formerAddresses(record.data), from + ':' + id];
    if (Array.isArray(data.attachments)) {
      data.attachments = data.attachments.map(item => object(item) && mapping.has(item.path) ? { ...item, path: mapping.get(item.path) } : item);
    }
    const replacements = replacedBy.get(from + ':' + id);
    if (replacements && holdsCurrentWork(data)) {
      const final = replacements.find(item => !unfinished.has(item.status));
      if (final && definitions[idPattern.exec(id)[1]][2].includes('superseded')) {
        Object.assign(data, { status: 'superseded', updated: date });
        report.superseded.push({ id: nextId, by: final.id });
      } else report.waiting.push({ id: nextId, by: replacements[0].id });
    }
    // The new owner answers for current work. Finished records keep the person who wrote them.
    if (holdsCurrentWork(data)) data.owner = member.handle;
    writes.push({ relative: target, after: renderRecord(data, body) });
    register(registerOf(target), registerRow(data, target));
    report.records++;
  }
  const attached = [...mapping].filter(([file]) => file.startsWith('sources/attachments/'));
  for (const row of (optionalRead(zonePath(source, attachmentsRegister)) ?? '').split(/\r?\n/).filter(line => line.startsWith('|'))) {
    const match = attached.filter(([file]) => row.includes(path.posix.basename(file))).sort((a, b) => b[0].length - a[0].length)[0];
    if (match) register(attachmentsRegister, row.replaceAll(path.posix.basename(match[0]), path.posix.basename(match[1])));
  }
  for (const [file, rows] of registers) {
    const before = optionalRead(zonePath(zone, file));
    const base = before ?? '# ' + path.posix.dirname(file) + '\n\n| Record | Title | Status |\n| --- | --- | --- |\n';
    const lines = new Set(base.split(/\r?\n/));
    const added = rows.filter(row => !lines.has(row));
    if (added.length) writes.push({ relative: file, before, after: base.trimEnd() + '\n' + added.join('\n') + '\n' });
  }
  for (const name of new Set(files.filter(file => /^my-skills\/[^/]+\//.test(file)).map(file => file.split('/')[1]))) {
    if (fs.existsSync(zonePath(zone, 'my-skills/' + name))) { report.skipped_skills.push(name); continue; }
    report.skills.push(name);
    for (const file of files.filter(item => item.startsWith('my-skills/' + name + '/'))) writes.push({ relative: file, after: fs.readFileSync(zonePath(source, file)) });
  }
  const identity = zoneIdentity(zone);
  // Last, so an interrupted run is offered again and continues where it stopped.
  writes.push({ relative: '.ctx-zone.json', before: optionalRead(zonePath(zone, '.ctx-zone.json')),
    after: jsonWrite({ ...identity, taken_over: { ...identity.taken_over, [from]: date } }) });
  const over = pathBudget(root, zone, manifest, writes.map(item => item.relative)).filter(item => !item.ok);
  if (over.length) throw new Error('Path too long for this computer or SharePoint: ' + over.map(item => item.file).join(', '));
  const pendingPaths = new Set(status(zone).flatMap(item => [item.path, item.from].filter(Boolean)));
  return { zone, former, report, writes, edited: writes.map(item => item.relative).filter(file => pendingPaths.has(file)) };
}

function applyTakeover(plan) {
  if (plan.edited.length) {
    throw new Error('Save or set aside your own unsaved changes first, so the takeover gets its own commit: ' + plan.edited.join(', '));
  }
  for (const { relative, before } of plan.writes) {
    if (optionalRead(zonePath(plan.zone, relative)) !== before) throw new Error('Changed after preview: ' + relative + '. Run ctx takeover again.');
  }
  for (const { relative, before, after } of plan.writes) {
    const file = zonePath(plan.zone, relative);
    if (before !== undefined) atomicWrite(file, after);
    else if (!writeNew(file, after)) throw new Error('Destination appeared after preview: ' + relative);
  }
  // Paths go through standard input: a long list does not fit on a Windows command line.
  const input = plan.writes.map(item => item.relative + '\0').join('');
  const list = ['--pathspec-from-file=-', '--pathspec-file-nul'];
  git(plan.zone, ['add', '--force', ...list], { input });
  git(plan.zone, ['commit', '--quiet', '--only', '-m', 'Take over the records of ' + plan.former.display_name, ...list], { input });
}

module.exports = { planTakeover, applyTakeover };
