'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { walk, zonePath, nonempty, optionalRead, digest, object } = require('./files');
const { memberRelative, knownWorkItem } = require('./model');
const {
  definitions, evidence, classes, address, revision, idPattern, idText, dateValid,
  markdownPaths, indexRecords, withoutFences, headingExists, holdsCurrentWork,
} = require('./records');

const known = value => nonempty(value) && !/^(unknown|none|n\/a)$/i.test(value.trim());
const knownDate = value => typeof value === 'string' &&
  (/^\d{4}$/.test(value) || /^\d{4}-\d{2}$/.test(value) && dateValid(value + '-01') || dateValid(value));

function conflictCopies(zone) {
  const files = walk(zone, { skip(name) { return name === 'temp' || name === 'scripts/lib'; } });
  const lower = new Set(files.map(file => file.toLowerCase()));
  return files.filter(file => {
    const name = path.posix.basename(file);
    // OneDrive can include a localized conflict marker in its filenames.
    if (/(?:conflicted? copy|conflict copy|\.sync-conflict|\u043a\u043e\u043f\u0456\u044f \u043a\u043e\u043d\u0444\u043b\u0456\u043a\u0442\u0443)/i.test(name)) return true;
    if (file.startsWith('.git/') && /^(?:index|config|head|packed-refs|[0-9a-f]{38}|[0-9a-f]{62})[- (]/i.test(name)) return true;
    const number = file.replace(/ \(\d+\)(?=\.[^.]+$|$)/, '');
    if (file !== number && lower.has(number.toLowerCase())) return true;
    const device = /^(.*?)[ -]([A-Z0-9][A-Z0-9-]{2,})(\.[^.]+)$/.exec(file);
    return device && lower.has((device[1] + device[3]).toLowerCase());
  });
}

function checkZone({ root, zone, manifest, member }) {
  const errors = [];
  const warnings = [];
  const report = (list, file, field, reason) => list.push({ file, field, reason });
  const error = (...fields) => report(errors, ...fields);
  const warn = (...fields) => report(warnings, ...fields);
  const own = indexRecords(zone, error);
  const peers = new Map();
  const pairs = new Map();
  const historical = new Map();
  const readCache = new Map();
  function read(relative) {
    if (!readCache.has(relative)) readCache.set(relative, optionalRead(zonePath(zone, relative)));
    return readCache.get(relative);
  }

  function resolve(ref, file, field) {
    const remote = address.exec(ref);
    const handle = remote?.[1] ?? member.handle;
    const id = remote?.[2] ?? ref;
    let index = own;
    if (handle !== member.handle) {
      const peer = manifest.members.find(item => item.handle === handle);
      if (!peer) { error(file, field, 'unknown member: ' + handle); return; }
      if (!peers.has(handle)) {
        try {
          const peerZone = zonePath(root, memberRelative(peer));
          const map = indexRecords(peerZone, (relative, key, reason) => warn(file, field, handle + ':' + relative + ' ' + key + ': ' + reason));
          const peerIndex = optionalRead(zonePath(peerZone, 'context/INDEX.md'));
          peers.set(handle, { map, coverage: Boolean(peerIndex) });
        } catch {
          peers.set(handle, null);
        }
      }
      const scanned = peers.get(handle);
      if (!scanned || (!scanned.coverage && !scanned.map.has(id))) {
        warn(file, field, 'unavailable on this device: ' + ref);
        return;
      }
      index = scanned.map;
    }
    const matches = index.get(id) ?? [];
    if (matches.length !== 1) {
      error(file, field, matches.length ? 'ambiguous ' + ref + ' at ' + matches.map(item => item.path).join(', ') : 'broken reference: ' + ref);
      return;
    }
    return matches[0];
  }

  for (const [id, entries] of own) {
    for (const { path: file, data, body } of entries) {
      const match = idPattern.exec(id);
      const prefix = match?.[1];
      const def = Object.hasOwn(definitions, prefix) ? definitions[prefix] : null;
      const stamp = match?.[2].replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
      if (!def || !dateValid(stamp)) error(file, 'id', 'invalid record ID: ' + id);
      if (entries.length > 1) error(file, 'id', 'duplicate ' + id + ' at ' + entries.map(entry => entry.path).join(', '));
      if (data.schema_version !== 1) error(file, 'schema_version', 'expected 1');
      if (def && data.kind !== def[1]) error(file, 'kind', 'expected ' + def[1]);
      if (def && !def[2].includes(data.status)) error(file, 'status', 'expected one of ' + def[2].join(', '));
      if (!evidence.includes(data.evidence_state)) error(file, 'evidence_state', 'unknown evidence state');
      for (const field of ['title', 'owner', 'feature', 'release', 'scope']) {
        if (!nonempty(data[field])) error(file, field, 'required string; use unknown where appropriate');
      }
      for (const field of ['feature', 'release']) {
        if (known(data[field]) && !manifest.glossary[field].includes(data[field])) error(file, field, 'not in the team glossary');
      }
      for (const field of ['created', 'updated']) {
        if (!dateValid(data[field])) error(file, field, 'expected a valid ISO date (YYYY-MM-DD)');
      }
      if (dateValid(data.created) && dateValid(data.updated) && data.updated < data.created) error(file, 'updated', 'precedes created');
      // Optional lifecycle fields: the owner's last confirmation that the record still applies, and archive provenance.
      for (const field of ['last_reviewed', 'archived_at']) {
        if (data[field] === undefined) continue;
        if (!dateValid(data[field])) error(file, field, 'expected a valid ISO date (YYYY-MM-DD)');
        else if (dateValid(data.created) && data[field] < data.created) error(file, field, 'precedes created');
      }
      if (data.archived_from !== undefined && !nonempty(data.archived_from)) error(file, 'archived_from', 'expected the former path');
      for (const field of ['source_ids', 'supersedes', 'topics', 'work_items']) {
        if (!Array.isArray(data[field]) || !data[field].every(nonempty)) {
          error(file, field, 'expected a list of strings');
          continue;
        }
        for (const ref of data[field]) {
          if (field === 'topics' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ref)) error(file, field, 'expected kebab-case topic: ' + ref);
          if (field === 'work_items' && !knownWorkItem(manifest.glossary, ref)) error(file, field, 'not in the team glossary or its work item formats: ' + ref);
          if (!['source_ids', 'supersedes'].includes(field)) continue;
          const target = resolve(ref, file, field);
          if (target && field === 'source_ids' && target.data.kind !== 'source') error(file, field, ref + ' must reference a SRC');
        }
      }
      const section = file.split('/')[0];
      if (def && section !== def[0] && section !== 'archive') error(file, 'kind', 'record belongs in ' + def[0] + '/ or archive/');
      if (section === 'archive' && holdsCurrentWork(data)) {
        warn(file, 'status', data.status + ' is current work; restore it with ctx archive --restore --id ' + id + ' or set a final status');
      }
      const register = section + '/README.md';
      const registerText = withoutFences((read(register) ?? '').replace(/\r\n/g, '\n'));
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!new RegExp('(?:^|[^\\w-])' + escaped + '(?![\\w-])').test(registerText)) {
        error(register, 'register', 'missing entry for ' + id + ' (' + file + ')');
      }

      if (prefix === 'SRC') {
        for (const field of ['source_type', 'author', 'event_date', 'captured_at', 'acquisition', 'source_version', 'source_locator']) {
          if (!nonempty(data[field])) error(file, field, 'required source metadata');
        }
        if (!dateValid(data.captured_at)) error(file, 'captured_at', 'expected a valid ISO date (YYYY-MM-DD)');
        if (known(data.event_date) && !knownDate(data.event_date)) error(file, 'event_date', 'expected an ISO year, month or date');
        if (!known(data.source_locator)) error(file, 'source_locator', 'provide a retrievable location or a precise message, section, or timestamp');
        if (!body.trim()) error(file, 'body', 'include the permitted excerpt, a reported summary, or a link and coverage note');
        if (data.source_language && !/^en(?:glish|-|$)/i.test(data.source_language)) {
          for (const field of ['translation_by', 'translation_at', 'translation_limits']) {
            if (!known(data[field])) error(file, field, 'required for an English rendition');
          }
          if (!dateValid(data.translation_at)) error(file, 'translation_at', 'expected an ISO date');
          if (!/English rendition/i.test(withoutFences(body))) error(file, 'body', 'English rendition heading is required');
        }
        if (data.attachments != null && !Array.isArray(data.attachments)) error(file, 'attachments', 'expected a list');
        for (const attachment of Array.isArray(data.attachments) ? data.attachments : []) {
          if (!object(attachment) || typeof attachment.path !== 'string' || !attachment.path.startsWith('sources/attachments/') ||
              !nonempty(attachment.format) || !Number.isSafeInteger(attachment.bytes) || attachment.bytes < 0 ||
              !/^[0-9a-f]{64}$/.test(attachment.sha256)) {
            error(file, 'attachments', 'expected path, format, byte count and SHA-256');
            continue;
          }
          try {
            const bytes = path.posix.normalize(attachment.path).startsWith('sources/attachments/')
              ? optionalRead(zonePath(zone, attachment.path), null) : undefined;
            if (!bytes || bytes.length !== attachment.bytes || digest(bytes) !== attachment.sha256) error(file, 'attachments', 'missing or mismatched bytes: ' + attachment.path);
          } catch (err) { error(file, 'attachments', err.message); }
        }
      }

      if (prefix === 'DEC' || prefix === 'ADR') {
        for (const field of ['recorded_by', 'decided_by', 'decided_at', 'decision_scope', 'decision_source_id', 'decision_locator']) {
          if (!nonempty(data[field])) error(file, field, 'required decision metadata; use unknown for unconfirmed details');
        }
        if (data.status === 'accepted') {
          const route = manifest.decision_authorities.find(item => item.scope === data.decision_scope);
          // Someone who was responsible at the time keeps their decisions after the topic passes on.
          const former = (Array.isArray(route?.former) ? route.former : []).some(item => item?.handle === data.decided_by && knownDate(data.decided_at) &&
            data.decided_at <= item.until && (!item.from || data.decided_at >= item.from.slice(0, data.decided_at.length)));
          if (!route || (!former && ![route.responsible, ...(route.delegates ?? [])].includes(data.decided_by))) {
            error(file, 'decided_by', 'no matching authority for decision_scope ' + data.decision_scope);
          }
          if (!knownDate(data.decided_at)) error(file, 'decided_at', 'accepted decision needs an ISO date at the precision known');
          if (!known(data.decision_locator)) error(file, 'decision_locator', 'accepted decision needs an exact source locator');
          const source = known(data.decision_source_id) && resolve(data.decision_source_id, file, 'decision_source_id');
          if (!known(data.decision_source_id) || !Array.isArray(data.source_ids) || !data.source_ids.includes(data.decision_source_id) || source?.data.kind !== 'source') {
            error(file, 'decision_source_id', 'accepted decision needs an accessible SRC listed in source_ids');
          } else if (known(data.decision_locator) && ![source.data.source_locator, source.data.original_locator,
            withoutFences(source.body)].some(value => typeof value === 'string' && value.includes(data.decision_locator)) &&
            !headingExists(source.body, data.decision_locator)) {
            error(file, 'decision_locator', 'locator does not match the cited SRC');
          }
          if (data.evidence_state !== 'verified') error(file, 'evidence_state', 'accepted requires verification of explicit approval');
        }
      }

      if (prefix === 'FND') {
        if (!Array.isArray(data.records) || data.records.length !== 2 || data.records[0] === data.records[1] ||
            !data.records.every(ref => typeof ref === 'string' && address.test(ref))) {
          error(file, 'records', 'expected two distinct handle:ID addresses');
        } else {
          const key = [...data.records].sort().join('|');
          if (pairs.has(key)) error(file, 'records', 'pair already recorded in ' + pairs.get(key));
          pairs.set(key, file);
          for (const [i, ref] of data.records.entries()) {
            // A deleted record can still be cited at its last accessible revision.
            if (!data.deleted_records?.includes(ref)) resolve(ref, file, 'records[' + i + ']');
            else if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(data.revisions?.[i])) error(file, 'revisions', 'deleted record requires its last SHA');
            else historical.set(file, [...(historical.get(file) ?? []), ref]);
          }
        }
        if (!Array.isArray(data.revisions) || data.revisions.length !== 2 || !data.revisions.every(value => typeof value === 'string' && revision.test(value))) {
          error(file, 'revisions', 'expected two SHAs, wip or unknown in record order');
        }
        if (!classes.includes(data.class)) error(file, 'class', 'unknown alignment class');
        for (const field of ['question', 'ask']) {
          if (!known(data[field])) error(file, field, 'required for a finding');
        }
        if ((withoutFences(body).match(/(?:^|\n)>[ \t]+\S[^\n]*(?:\n>[^\n]*)*/g) ?? []).length < 2) {
          error(file, 'body', 'include two separate evidence quotations');
        }
      }

      if ((prefix === 'FND' || prefix === 'GAP') && data.status === 'resolved') {
        const match = typeof data.resolution_decision_id === 'string' && (address.exec(data.resolution_decision_id) ?? [null, member.handle, data.resolution_decision_id]);
        const decision = match && match[1] === member.handle && resolve(match[2], file, 'resolution_decision_id');
        if (decision?.data.kind !== 'decision' || !knownDate(decision.data.decided_at) ||
            !Array.isArray(decision.data.participants) || !decision.data.participants.length || !decision.data.participants.every(nonempty) ||
            !Array.isArray(decision.data.source_ids) || !decision.data.source_ids.length ||
            !known(decision.data.conclusion)) {
          error(file, 'resolution_decision_id', 'resolved requires a local DEC with date, participants, conclusion and sources');
        }
      }
    }
  }

  function checkLink(file, line, raw, obsidian = false) {
    const value = raw.replace(/^<|>$/g, '');
    if (/^(?:https?:|mailto:|tel:|data:)/i.test(value)) return;
    const [rawPath, rawAnchor] = value.split('#', 2);
    try {
      const target = decodeURIComponent(rawPath);
      const anchor = rawAnchor && decodeURIComponent(rawAnchor);
      if (address.test(target)) {
        const match = resolve(target, file, 'line ' + line);
        if (match && anchor && !headingExists(match.body, anchor)) error(file, 'line ' + line, 'broken heading: ' + value);
        return;
      }
      if (obsidian && idPattern.test(target)) {
        const match = resolve(target, file, 'line ' + line);
        if (match && anchor && !headingExists(match.body, anchor)) error(file, 'line ' + line, 'broken heading: ' + value);
        return;
      }
      const base = target ? path.posix.normalize(path.posix.join(path.posix.dirname(file), target)) : file;
      if (path.posix.isAbsolute(target) || /^[a-z]:[\\/]/i.test(target)) throw new Error('absolute path is not a zone link');
      if (base === 'temp' || base.startsWith('temp/')) return;
      let options = [base];
      if (obsidian && target) {
        const matches = markdownPaths(zone).filter(item => item === target || item.endsWith('/' + target) ||
          item === target + '.md' || item.endsWith('/' + target + '.md'));
        options = [...new Set([base, base + '.md', target, target + '.md', ...matches])];
      }
      const found = options.filter(item => fs.existsSync(zonePath(zone, item)));
      if (found.length > 1) error(file, 'line ' + line, 'ambiguous link: ' + found.join(', '));
      else if (!found.length) error(file, 'line ' + line, 'broken link: ' + value);
      else if (anchor) {
        const fullPath = zonePath(zone, found[0]);
        const text = fs.statSync(fullPath).isDirectory() ? read(found[0] + '/README.md') : read(found[0]);
        if (!text || !headingExists(text, anchor)) error(file, 'line ' + line, 'broken heading: ' + value);
      }
    } catch (failure) {
      const message = failure.message ?? String(failure);
      if (['EACCES', 'EPERM', 'EIO', 'ETIMEDOUT'].includes(failure.code)) warn(file, 'line ' + line, 'unavailable: ' + message);
      else error(file, 'line ' + line, message);
    }
  }

  for (const file of [...markdownPaths(zone), 'README.md', 'CHANGELOG.md']) {
    try {
      const text = read(file)?.replace(/\r\n/g, '\n');
      if (!text) continue;
      let offset = 0;
      let body = text;
      if (text.startsWith('---\n')) {
        const end = /^---[ \t]*$/gm;
        end.lastIndex = 4;
        const match = end.exec(text);
        if (match) {
          body = text.slice(match.index + match[0].length + 1);
          offset = text.slice(0, match.index + 1).split('\n').length;
        }
      }
      for (const [i, row] of withoutFences(body).split('\n').entries()) {
        if (/^ {0,3}>/.test(row)) continue;
        const links = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]|\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)|^\s*\[[^\]]+\]:\s*(<[^>]+>|\S+)/g;
        for (const match of row.matchAll(links)) checkLink(file, offset + i + 1, match[1] ?? match[2] ?? match[3], Boolean(match[1]));
        const textOnly = row.replace(links, '').replace(/https?:\/\/[^\s<>]+/g, '');
        for (const match of textOnly.matchAll(new RegExp('(?<![\\w-])([a-z0-9-]+:' + idText + ')(?![\\w-])', 'g'))) {
          if (!historical.get(file)?.includes(match[1])) resolve(match[1], file, 'line ' + (offset + i + 1));
        }
      }
    } catch (failure) {
      error(file, 'read', failure.message);
    }
  }
  for (const file of conflictCopies(zone)) warn(file, 'sync', 'possible OneDrive conflict copy; inspect both versions');
  return { errors, warnings, records: own.size };
}

function printCheck(result) {
  for (const [label, list] of [['ERROR', result.errors], ['WARNING', result.warnings]]) {
    for (const { file, field, reason } of list) console.log(label + ' ' + file + ' [' + field + '] ' + reason);
  }
  console.log(result.records + ' records, ' + result.errors.length + ' errors, ' + result.warnings.length + ' warnings');
  return result.errors.length ? 1 : 0;
}

module.exports = { checkZone, printCheck, conflictCopies };
