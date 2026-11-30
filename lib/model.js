'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { jsonRead, zonePath, nonempty, object } = require('./files');

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reserved = /^(con|prn|aux|nul|com[0-9]|lpt[0-9]|forms|desktop-ini|vti)$/i;
// Ukrainian letters in alphabetical order. Pairs give the initial and medial forms.
const transliteration = {
  \u0430: 'a', \u0431: 'b', \u0432: 'v', \u0433: 'h', \u0491: 'g', \u0434: 'd', \u0435: 'e', \u0454: ['ye', 'ie'],
  \u0436: 'zh', \u0437: 'z', \u0438: 'y', \u0456: 'i', \u0457: ['yi', 'i'], \u0439: ['y', 'i'], \u043a: 'k',
  \u043b: 'l', \u043c: 'm', \u043d: 'n', \u043e: 'o', \u043f: 'p', \u0440: 'r', \u0441: 's', \u0442: 't',
  \u0443: 'u', \u0444: 'f', \u0445: 'kh', \u0446: 'ts', \u0447: 'ch', \u0448: 'sh', \u0449: 'shch', \u044c: '',
  \u044e: ['yu', 'iu'], \u044f: ['ya', 'ia'],
};

// Work item numbers follow the team's tracker, so the glossary names formats instead of listing every item.
const workItemFormats = {
  'azure-devops': { label: 'Azure DevOps', example: 'AB#123', pattern: /^AB#[1-9]\d*$/ },
  jira: { label: 'Jira', example: 'PROJ-123', pattern: /^[A-Z][A-Z0-9_]+-[1-9]\d*$/ },
  github: { label: 'GitHub Issues', example: '#123 or owner/repo#123', pattern: /^(?:[\w.-]+\/[\w.-]+)?#[1-9]\d*$/ },
};

function knownWorkItem(glossary, ref) {
  return glossary.work_items.includes(ref) || (glossary.work_item_formats ?? []).some(name => workItemFormats[name]?.pattern.test(ref));
}

function slugify(name) {
  return name.trim().toLowerCase().normalize('NFC').replace(/['’\u02bc]/g, '')
    .replace(/\p{L}+/gu, word => Array.from(word, (letter, index) => {
      if (letter === '\u0433' && word[index - 1] === '\u0437') return 'gh';
      const mapped = transliteration[letter];
      return Array.isArray(mapped) ? mapped[index === 0 ? 0 : 1] : mapped ?? letter;
    }).join(''))
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function segment(value, max, label) {
  if (!nonempty(value) || !slugPattern.test(value) || value.length > max || reserved.test(value)) {
    throw new Error(label + ' must be a supported ASCII kebab-case path segment (1–' + max + ' characters)');
  }
  return value;
}

function validateMember(member, needsEmail = false) {
  if (!object(member)) throw new Error('Each roster member must be a mapping');
  segment(member.handle, 32, 'Handle');
  if (!nonempty(member.display_name) || !Array.isArray(member.roles) || !member.roles.every(nonempty)) {
    throw new Error(member.handle + ' needs display_name and a roles list');
  }
  if (needsEmail && (typeof member.email !== 'string' || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(member.email))) {
    throw new Error(member.handle + ' needs a corporate email');
  }
  return member;
}

function validateManifest(value) {
  if (!object(value) || value.schema_version !== 1 || !nonempty(value.team_id) ||
      !nonempty(value.context_name) || !nonempty(value.template_version)) {
    throw new Error('Expected a schema 1 team manifest with team_id, context_name and template_version');
  }
  segment(value.folder_slug, 48, 'Folder slug');
  if (!object(value.storage) || !['sharepoint', 'local'].includes(value.storage.provider)) {
    throw new Error('Select a SharePoint/OneDrive library or a local synthetic demo');
  }
  if (value.storage.provider === 'sharepoint') {
    if (!nonempty(value.storage.tenant) || !nonempty(value.storage.library_url)) {
      throw new Error('SharePoint requires storage.tenant and storage.library_url');
    }
    const url = new URL(value.storage.library_url);
    if (url.protocol !== 'https:') throw new Error('SharePoint library URL must use HTTPS');
  }
  for (const key of ['members', 'decision_authorities', 'allowed_ai_clients']) {
    if (!Array.isArray(value[key])) throw new Error(key + ' must be a list');
  }
  if (!object(value.glossary)) throw new Error('glossary must be a mapping');
  for (const key of ['feature', 'release', 'work_items']) {
    if (!Array.isArray(value.glossary[key]) || !value.glossary[key].every(nonempty)) {
      throw new Error('glossary.' + key + ' must be a list of keys');
    }
  }
  const formats = value.glossary.work_item_formats;
  if (formats != null && (!Array.isArray(formats) || !formats.every(name => Object.hasOwn(workItemFormats, name)))) {
    throw new Error('glossary.work_item_formats must list ' + Object.keys(workItemFormats).join(', '));
  }
  const handles = new Set();
  for (const member of value.members) {
    validateMember(member);
    if (handles.has(member.handle)) throw new Error('Duplicate handle: ' + member.handle);
    if (member.state != null && !['active', 'archived'].includes(member.state)) throw new Error('Invalid member state: ' + member.handle);
    handles.add(member.handle);
  }
  const scopes = new Set();
  for (const entry of value.decision_authorities) {
    if (!object(entry) || !['scope', 'responsible', 'delegation', 'canonical_source'].every(key => nonempty(entry[key])) ||
        !handles.has(entry.responsible) || (entry.delegates != null &&
        (!Array.isArray(entry.delegates) || !entry.delegates.every(item => handles.has(item))))) {
      throw new Error('Each authority needs scope, roster handle responsible, delegation and canonical_source; delegates are roster handles');
    }
    if (scopes.has(entry.scope)) throw new Error('Duplicate authority for scope: ' + entry.scope);
    scopes.add(entry.scope);
  }
  if (!value.allowed_ai_clients.every(nonempty)) throw new Error('allowed_ai_clients must contain client names');
  for (const field of ['data_policy', 'ai_configuration']) {
    if (value[field] != null && !nonempty(value[field])) throw new Error(field + ' must be a text description');
  }
  return value;
}

function manifestAt(root) {
  return validateManifest(jsonRead(fs.readFileSync(zonePath(root, 'manifest.json'), 'utf8')));
}

function teamRoot(start, { allowLegacy = false } = {}) {
  let current = fs.realpathSync(start);
  while (!fs.existsSync(path.join(current, 'manifest.json'))) {
    if (fs.existsSync(path.join(current, 'manifest.yaml'))) {
      if (allowLegacy) return current;
      throw new Error('Legacy YAML manifest at ' + current + '. Run ctx migrate-json --team from that directory.');
    }
    const parent = path.dirname(current);
    if (parent === current) throw new Error('No team manifest found. Supply --root with the synchronized team directory.');
    current = parent;
  }
  return current;
}

function memberAt(manifest, handle) {
  const member = manifest.members.find(item => item.handle === handle);
  if (!member) throw new Error('Unknown member: ' + handle);
  return member;
}

function memberRelative(member) {
  return (member.state === 'archived' ? 'archive/' : 'members/') + member.handle;
}

function ownZone(start) {
  const root = teamRoot(start);
  const [container, handle] = path.relative(root, fs.realpathSync(start)).split(path.sep);
  if (container !== 'members' || !handle) throw new Error('Run from your active personal zone');
  const manifest = manifestAt(root);
  const member = memberAt(manifest, handle);
  if (member.state === 'archived') throw new Error('This member is archived');
  const zone = zonePath(root, memberRelative(member));
  if (!fs.existsSync(path.join(zone, '.ctx-zone.json')) && fs.existsSync(path.join(zone, '.ctx-zone.yaml'))) {
    throw new Error('This zone still uses YAML. Run ctx migrate-json from the zone.');
  }
  return { root, zone, manifest, member };
}

module.exports = { workItemFormats, knownWorkItem, slugify, segment, validateMember, validateManifest, manifestAt, teamRoot, memberAt, memberRelative, ownZone };
