'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { zonePath, optionalRead, writeNew, walk, digest, object, nonempty } = require('./files');
const { memberRelative } = require('./model');
const { conflictCopies } = require('./check');
const { frontMatter, dateValid, headingExists, withoutFences, indexRecords, idText } = require('./records');

// The optional domain wiki: <team>/knowledge. Curators' agents write it, every member's agent reads it.
// The manifest key "knowledge" turns it on: {"curators": [handles], "language": "English", "rules": ""}.
const wikiDir = 'knowledge';
const classes = ['normative', 'decision', 'client', 'reference', 'theory'];
const classList = classes.join('|');
const generated = ['index.md', 'log.md'];
const shared = ['overview.md', 'glossary.md', 'conflicts.md'];
const noise = name => ['.DS_Store', 'desktop.ini'].includes(path.posix.basename(name)) || /^\.ctx-.*\.pending$/.test(path.posix.basename(name));

function wikiSettings(manifest) {
  if (!object(manifest.knowledge)) return undefined;
  const { curators, language, rules } = manifest.knowledge;
  return {
    curators: Array.isArray(curators) ? curators.filter(nonempty) : [],
    language: nonempty(language) ? language : 'English', rules: nonempty(rules) ? rules : '',
  };
}

const isCurator = (manifest, handle) => Boolean(wikiSettings(manifest)?.curators.includes(handle));

// Checked when the settings are written. Reading stays tolerant, so a typo in the manifest never blocks a zone.
function validateWiki(manifest) {
  if (manifest.knowledge === undefined) return manifest;
  const { knowledge } = manifest;
  if (!object(knowledge) || !Array.isArray(knowledge.curators) || !nonempty(knowledge.language) || typeof (knowledge.rules ?? '') !== 'string') {
    throw new Error('knowledge needs a curators list and a language');
  }
  if (!knowledge.curators.length) throw new Error('The wiki needs at least one curator. Add another curator before removing this one.');
  for (const handle of knowledge.curators) {
    const member = manifest.members.find(item => item.handle === handle);
    if (!member || member.state === 'archived') throw new Error('A wiki curator must be an active member: ' + handle);
  }
  if (new Set(knowledge.curators).size !== knowledge.curators.length) throw new Error('A curator is listed twice');
  return manifest;
}

const starter = {
  'README.md': '# Domain wiki\n\nReference knowledge for the whole team: the domain, the customer, standards and terms. Start with [the index](wiki/index.md).\n\n' +
    'To add a document or a link, ask your assistant: "Add this to the wiki". It goes to `inbox/`, and a curator processes it. Pages are written by the curators\' assistants, so please do not edit them by hand.\n',
  'inbox/README.md': '# Inbox\n\nPut documents for the wiki here, with a short note on what they are and why the team needs them. Your assistant can write the note.\n',
  'originals/README.md': '# Originals\n\nProcessed documents, unchanged.\n',
  'sources/README.md': '# Sources\n\nThe text of every processed document or page. Wiki pages cite these files.\n',
  'wiki/overview.md': '# Overview\n',
  'wiki/glossary.md': '# Glossary\n',
  'wiki/conflicts.md': '# Conflicts between sources\n',
  'wiki/log.md': '# Log\n',
};

function installWiki(root) {
  for (const [file, text] of Object.entries(starter)) writeNew(zonePath(root, wikiDir + '/' + file), text);
  writeNew(zonePath(root, wikiDir + '/wiki/index.md'), wikiIndex({ pages: [], sources: new Map() }));
}

function accessSteps(manifest, accounts = {}) {
  if (manifest.storage.provider !== 'sharepoint') return [];
  const base = (manifest.storage.library_root ? '' : manifest.folder_slug + '/') + wikiDir;
  return [
    'Open ' + base + ' > Manage access: stop inheriting permissions and keep the project group Read.',
    'Give Contribute on ' + base + ' to the curators only: ' +
      wikiSettings(manifest).curators.map(handle => handle + (accounts[handle] ? ' (' + accounts[handle] + ')' : '')).join(', ') + '.',
    'Open ' + base + '/inbox > Manage access: give the project group Contribute, so everyone can submit documents.',
  ];
}

// Files people put into inbox/. Names come from any member, so control characters are dropped before printing.
function inboxItems(root) {
  const dir = zonePath(root, wikiDir + '/inbox');
  if (!fs.existsSync(dir)) return [];
  return walk(dir, { skip: noise }).filter(file => file !== 'README.md').map(file => file.replace(/[\u0000-\u001f\u007f-\u009f]/g, ''));
}

// OneDrive conflict copies of pages and sources. People name inbox and original files as they like, and a
// valid page name such as kpi-2025.md next to kpi.md is not a copy; a real one repeats the page id.
function wikiConflicts(knowledge) {
  return conflictCopies(knowledge).filter(file => !/^(?:inbox|originals)\//.test(file) && !/^wiki\/[a-z0-9-]+\/[a-z0-9-]+\.md$/.test(file));
}

// Split a page into the pieces that each need a citation: paragraphs, list items, table rows and quotations.
function statements(body) {
  const found = [];
  let current;
  const flush = () => { if (current) found.push(current); current = undefined; };
  const lines = withoutFences(body).replace(/<!--[\s\S]*?-->/g, text => text.replace(/[^\n]/g, '')).split('\n');
  for (const [index, line] of lines.entries()) {
    if (!line.trim() || /^ {0,3}#{1,6}\s/.test(line) || /^ {0,3}([-*_])(?: *\1){2,}\s*$/.test(line)) { flush(); continue; }
    if (/^\s*\|/.test(line)) {
      flush();
      const separator = text => /^\s*\|[\s:|-]*-[\s:|-]*$/.test(text ?? '');
      if (!separator(line) && !separator(lines[index + 1])) found.push({ kind: 'row', line: index + 1, text: line });
      continue;
    }
    const kind = /^\s*>/.test(line) ? 'quote' : /^\s*(?:[-+*]|\d+[.)])\s+/.test(line) ? 'item' : undefined;
    if (kind === 'item' || (kind === 'quote' && current?.kind !== 'quote')) flush();
    current ??= { kind: kind ?? 'paragraph', line: index + 1, text: '' };
    current.text += (current.text ? ' ' : '') + line.replace(/^\s*>\s?/, '').trim();
  }
  flush();
  // "The customer does two things:" introduces the list or table below it, whose items carry the citations.
  return found.filter((item, index) => !(/:\**$/.test(item.text) && ['item', 'row'].includes(found[index + 1]?.kind)));
}

const linkPattern = /!?\[([^\]]*)\]\(<?([^)>\s]+)>?(?:\s+"[^"]*")?\)/g;
const citationPattern = () => new RegExp('\\[(?:(SRC-\\d{8}-[0-9A-Z]{3,4})#([^\\],]+)|([a-z0-9-]+):((?:DEC|ADR)-\\d{8}-[0-9A-Z]{3,4})), *(' + classList + ')\\]', 'g');
const squeeze = text => text.replace(/[*_`]/g, '').replace(/^[\s"'“”«»]+|[\s"'“”«»]+$/g, '').replace(/\s+/g, ' ');

function readSources(knowledge, error) {
  const sources = new Map();
  const base = path.join(knowledge, 'sources');
  if (!fs.existsSync(base)) return sources;
  for (const file of walk(base, { skip: noise })) {
    const relative = 'sources/' + file;
    if (file === 'README.md') continue;
    const [id, name, ...rest] = file.split('/');
    if (!new RegExp('^' + idText + '$').test(id) || !id.startsWith('SRC-') || name !== 'source.md' || rest.length) {
      error(relative, 'expected sources/SRC-YYYYMMDD-XXXX/source.md');
      continue;
    }
    try {
      const record = frontMatter(fs.readFileSync(zonePath(knowledge, relative), 'utf8'));
      if (!record) throw new Error('needs JSON front matter');
      sources.set(id, { path: relative, ...record });
    } catch (problem) { error(relative, problem.message); }
  }
  return sources;
}

function checkSource(knowledge, id, { path: file, data }, sources, error, warn) {
  if (data.id !== id || data.kind !== 'wiki-source') error(file, 'id must be ' + id + ' and kind must be wiki-source');
  if (!nonempty(data.title)) error(file, 'title is missing');
  if (!classes.includes(data.class)) error(file, 'class must be one of ' + classes.join(', '));
  if (!dateValid(data.read_at)) error(file, 'read_at must be a YYYY-MM-DD date');
  if (!['compiled', 'link'].includes(data.mode)) error(file, 'mode must be compiled or link');
  if (data.mode !== 'link' && !['complete', 'partial'].includes(data.coverage)) error(file, 'coverage must be complete or partial');
  if (data.coverage === 'partial') warn(file, 'partly read' + (nonempty(data.coverage_notes) ? ': ' + data.coverage_notes : ''));
  if (!nonempty(data.original) && !nonempty(data.url) && !nonempty(data.origin)) error(file, 'say where it comes from: original, url or origin');
  if (data.mode === 'link' && !nonempty(data.url)) error(file, 'mode link needs a url');
  if (nonempty(data.url) && !/^https?:\/\/[^\s]+$/.test(data.url)) error(file, 'url must start with https:// or http://');
  if (nonempty(data.original)) {
    if (!data.original.startsWith('originals/')) error(file, 'original must be a path under originals/');
    else {
      const bytes = optionalRead(zonePath(knowledge, data.original), null);
      if (bytes === undefined) error(file, 'the original is missing: ' + data.original);
      else if (digest(bytes) !== data.sha256) error(file, 'sha256 does not match ' + data.original + ' (' + digest(bytes) + ')');
    }
  }
  for (const old of Array.isArray(data.supersedes) ? data.supersedes : []) {
    if (!sources.has(old)) error(file, 'supersedes an unknown source: ' + old);
  }
}

function checkWiki(root, manifest) {
  const knowledge = zonePath(root, wikiDir);
  const errors = [];
  const warnings = [];
  const error = (file, reason) => errors.push({ file, reason });
  const warn = (file, reason) => warnings.push({ file, reason });
  if (!fs.existsSync(knowledge)) throw new Error('The folder ' + wikiDir + '/ is missing. Wait for OneDrive, or run ctx wiki init in the team folder.');
  // Nothing else belongs at the top, so nobody can plant agent instructions or Git settings next to the pages.
  for (const name of fs.readdirSync(knowledge)) {
    if (!['README.md', 'inbox', 'originals', 'sources', 'wiki', '.turn.json'].includes(name) && !noise(name)) error(name, 'unexpected file or folder; remove it');
  }
  for (const file of wikiConflicts(knowledge)) error(file, 'looks like a OneDrive conflict copy; compare it with the original and remove it');
  const sources = readSources(knowledge, error);
  for (const [id, source] of sources) {
    try { checkSource(knowledge, id, source, sources, error, warn); } catch (problem) { error(source.path, problem.message); }
  }
  const superseded = new Set([...sources.values()].flatMap(item => Array.isArray(item.data.supersedes) ? item.data.supersedes : []));
  for (const key of ['sha256', 'url']) {
    const seen = new Map();
    for (const [id, { path: file, data }] of sources) {
      if (!nonempty(data[key]) || superseded.has(id)) continue;
      // One page can list several documents, so links repeat only when the title is the same too.
      const value = data[key] + (key === 'url' && data.mode === 'link' ? '\n' + data.title : '');
      if (seen.has(value)) warn(file, 'same ' + key + ' as ' + seen.get(value));
      else seen.set(value, id);
    }
  }

  const zones = new Map();
  function decision(handle, id) {
    if (!zones.has(handle)) {
      const member = manifest.members.find(item => item.handle === handle);
      let records;
      try { records = member && indexRecords(zonePath(root, memberRelative(member))); } catch { /* the zone is not on this computer: reported as unknown */ }
      zones.set(handle, records);
    }
    return zones.get(handle)?.get(id)?.[0];
  }

  const pages = [];
  const ids = new Map();
  const linked = new Set();
  const cited = new Set();
  const base = path.join(knowledge, 'wiki');
  const files = fs.existsSync(base) ? walk(base, { skip: noise }) : [];
  for (const file of files) {
    const relative = 'wiki/' + file;
    if (generated.includes(file)) continue;
    if (/^[a-z0-9-]+\/[a-z0-9-]+\.(?:png|jpe?g|gif|webp)$/.test(file)) continue;
    const common = shared.includes(file);
    if (!common && !/^[a-z0-9-]+\/[a-z0-9-]{1,60}\.md$/.test(file)) {
      error(relative, 'expected wiki/FOLDER/PAGE.md in lowercase letters, digits and hyphens');
      continue;
    }
    let text;
    let data = {};
    let body;
    try {
      text = fs.readFileSync(zonePath(knowledge, relative), 'utf8');
      const record = frontMatter(text);
      if (!record && !common) throw new Error('needs JSON front matter');
      data = record?.data ?? {};
      body = record?.body ?? text.replace(/\r\n/g, '\n');
    } catch (problem) { error(relative, problem.message); continue; }
    if (!common) {
      if (!/^WIKI-[a-z0-9-]+$/.test(data.id ?? '') || data.kind !== 'wiki') error(relative, 'id must look like WIKI-page-name and kind must be wiki');
      else if (ids.has(data.id)) error(relative, 'same id as ' + ids.get(data.id));
      else ids.set(data.id, relative);
      if (!nonempty(data.title) || !nonempty(data.summary)) error(relative, 'title and summary are required; the index shows them');
      if (!['current', 'needs_review'].includes(data.status)) error(relative, 'status must be current or needs_review');
      if (data.status === 'needs_review') warn(relative, 'marked needs_review');
      pages.push({ file, path: relative, data, body });
    }
    const offset = text.replace(/\r\n/g, '\n').slice(0, text.replace(/\r\n/g, '\n').length - body.length).split('\n').length - 1;
    for (const item of statements(body)) {
      const at = relative + ':' + (item.line + offset);
      const citations = [...item.text.matchAll(citationPattern())];
      const rest = item.text.replace(citationPattern(), '');
      const links = [...rest.matchAll(linkPattern)];
      const plain = rest.replace(linkPattern, '');
      if (/\[[^\]]*\b(?:SRC|DEC|ADR)-\d{8}-[^\]]*\]/.test(plain)) {
        error(at, 'unreadable citation; write [SRC-YYYYMMDD-XXXX#heading, class] or [handle:DEC-YYYYMMDD-XXXX, decision]');
      } else if (!citations.length && /[\p{L}\p{N}]/u.test(plain) && !(file === 'overview.md' && links.length)) {
        error(at, 'no source: ' + item.text.slice(0, 80));
      }
      if (/\[\[/.test(plain)) error(at, 'use Markdown links instead of [[links]]');
      const quoted = [];
      for (const [, id, anchor, handle, recordId, kind] of citations) {
        if (id) {
          const source = sources.get(id);
          cited.add(id);
          if (!source) { error(at, 'unknown source ' + id); continue; }
          quoted.push(source.body);
          if (!headingExists(source.body, anchor.trim())) error(at, id + ' has no heading ' + anchor);
          if (source.data.class !== kind) error(at, id + ' has class ' + source.data.class + ', not ' + kind);
          if (superseded.has(id)) warn(at, 'cites ' + id + ', which a newer source replaced');
        } else {
          const record = decision(handle, recordId);
          if (!record) { error(at, 'unknown decision ' + handle + ':' + recordId); continue; }
          quoted.push(record.body);
          if (kind !== 'decision') error(at, handle + ':' + recordId + ' has class decision');
          if (record.data.status !== 'accepted') warn(at, handle + ':' + recordId + ' is ' + record.data.status + ', not accepted');
        }
      }
      if (item.kind === 'quote' && quoted.length && !quoted.some(source => squeeze(source).includes(squeeze(rest)))) {
        error(at, 'the quotation differs from its source');
      }
      for (const [, , target] of links) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
        try {
          const [name, anchor] = decodeURIComponent(target).split('#');
          const full = name ? path.posix.normalize(path.posix.join(path.posix.dirname(relative), name)) : relative;
          const content = optionalRead(zonePath(knowledge, full));
          if (content === undefined) throw new Error('missing');
          if (full !== relative) linked.add(full);
          if (anchor && !headingExists(content, anchor)) throw new Error('no such heading');
        } catch (problem) { error(at, 'broken link ' + target + ' (' + problem.message + ')'); }
      }
    }
  }
  for (const page of pages) if (!linked.has(page.path)) warn(page.path, 'no other page links here');
  for (const [id, { path: file, data }] of sources) if (!cited.has(id) && data.mode !== 'link' && !superseded.has(id)) warn(file, 'no page uses this source');
  const originals = path.join(knowledge, 'originals');
  const used = new Set([...sources.values()].map(item => item.data.original));
  if (fs.existsSync(originals)) {
    for (const file of walk(originals, { skip: noise })) {
      if (file !== 'README.md' && !used.has('originals/' + file)) warn('originals/' + file, 'no source describes this file');
    }
  }
  return { errors, warnings, pages, sources, superseded };
}

const oneLine = text => String(text ?? '').replace(/[\[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

// index.md is what every agent reads first: one line for each page and each source.
function wikiIndex({ pages, sources, superseded = new Set() }) {
  const lines = ['# Index', '', 'Generated by `ctx wiki finish`. Start with the [overview](overview.md), the [glossary](glossary.md) and the [conflicts](conflicts.md).'];
  const folders = [...new Set(pages.map(page => page.file.split('/')[0]))].sort();
  for (const folder of folders) {
    lines.push('', '## ' + folder[0].toUpperCase() + folder.slice(1), '');
    for (const { file, data } of pages.filter(page => page.file.startsWith(folder + '/'))) {
      lines.push('- [' + oneLine(data.title) + '](' + file + '): ' + oneLine(data.summary) + (data.status === 'needs_review' ? ' (needs review)' : ''));
    }
  }
  if (sources.size) lines.push('', '## Sources', '');
  for (const [id, { path: file, data }] of [...sources].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push('- [' + oneLine(data.title) + '](../' + file + '): ' + id + ', ' + data.class + (data.mode === 'link' ? ', link only' : '') +
      (data.coverage === 'partial' ? ', partly read' : '') + (superseded.has(id) ? ', replaced by a newer source' : '') + (nonempty(data.url) ? ', <' + data.url + '>' : ''));
  }
  return lines.join('\n') + '\n';
}

module.exports = {
  wikiDir, classes, noise, wikiSettings, isCurator, validateWiki, installWiki, accessSteps, inboxItems, wikiConflicts, checkWiki, wikiIndex,
};
