'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { jsonRead, zonePath, nonempty, object } = require('./files');

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reserved = /^(con|prn|aux|nul|com[0-9]|lpt[0-9]|forms|desktop-ini|vti)$/i;
const transliteration = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: ['ye', 'ie'],
  ж: 'zh', з: 'z', и: 'y', і: 'i', ї: ['yi', 'i'], й: ['y', 'i'], к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '',
  ю: ['yu', 'iu'], я: ['ya', 'ia'],
};

function slugify(name) {
  return name.trim().toLowerCase().normalize('NFC').replace(/['’ʼ]/g, '')
    .replace(/\p{L}+/gu, word => Array.from(word, (letter, index) => {
      if (letter === 'г' && word[index - 1] === 'з') return 'gh';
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

module.exports = { slugify, segment, validateMember, validateManifest, manifestAt, teamRoot, memberAt, memberRelative, ownZone };
