'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { zonePath, jsonRead, jsonWrite, atomicWrite, optionalRead, nonempty } = require('./files');
const { segment, slugify, validateMember, validateManifest, workItemFormats } = require('./model');
const { assertManifestUnchanged, publicMember } = require('./lifecycle');
const { teamGuide } = require('./templates');
const { validateWiki, wikiSettings } = require('./wiki');
const { setResponsible } = require('./handover');

// Requests and names are typed by people and printed in a terminal: no control characters.
const control = /[\u0000-\u001f\u007f-\u009f]/;

function plainText(value, label) {
  if (!nonempty(value) || control.test(value)) throw new Error(label + ' must be plain text');
  return value.trim();
}

function availableHandle(value, manifest, taken = []) {
  segment(value, 32, 'Short name');
  const owner = manifest.members.find(item => item.handle === value);
  if (owner || taken.includes(value)) throw new Error('The short name ' + value + ' is already used' + (owner ? ' by ' + owner.display_name : '') + '. Choose another one.');
  return value;
}

// Suggest a folder name from a display name: first name, then first and last, then numbered.
function suggestHandle(displayName, manifest, taken = []) {
  const words = slugify(displayName).split('-').filter(Boolean);
  const free = value => {
    try { return availableHandle(value, manifest, taken); } catch { return undefined; }
  };
  for (const candidate of [words[0], words.slice(0, 2).join('-'), words.join('-')]) {
    if (candidate && free(candidate.slice(0, 32).replace(/-+$/, ''))) return candidate.slice(0, 32).replace(/-+$/, '');
  }
  const base = (words[0] ?? 'member').slice(0, 28);
  for (let index = 2; ; index += 1) if (free(base + '-' + index)) return base + '-' + index;
}

function memberEntry({ handle, display_name, email, roles }) {
  return validateMember({
    handle, display_name: plainText(display_name, 'Name'), email: typeof email === 'string' ? email.trim() : email,
    roles: (roles ?? []).map(role => plainText(role, 'Role')),
  }, true);
}

const requestsDir = root => zonePath(root, 'requests');

function planRequest(root, manifest, input) {
  const entry = memberEntry(input);
  availableHandle(entry.handle, manifest);
  const file = zonePath(root, 'requests/' + entry.handle + '.json');
  const prior = optionalRead(file);
  if (prior !== undefined) {
    let earlier;
    try { earlier = jsonRead(prior); } catch { earlier = {}; }
    if (String(earlier.email).toLowerCase() !== entry.email.toLowerCase()) {
      throw new Error('Someone else already asked for the short name ' + entry.handle + '. Choose another one.');
    }
  }
  const request = { schema_version: 1, ...publicMember(entry), email: entry.email, requested_at: new Date().toISOString() };
  return { file, request };
}

function applyRequest(plan) {
  fs.mkdirSync(path.dirname(plan.file), { recursive: true });
  atomicWrite(plan.file, jsonWrite(plan.request));
}

// Request files come from anyone with access to requests/. Treat them as data and show problems.
function pendingRequests(root, manifest) {
  const dir = requestsDir(root);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(name => name.endsWith('.json')).sort().map(name => {
    const file = path.join(dir, name);
    try {
      const raw = jsonRead(fs.readFileSync(file, 'utf8'));
      const entry = memberEntry(raw);
      if (entry.handle + '.json' !== name) throw new Error('the file name does not match its short name');
      const member = manifest.members.find(item => item.handle === entry.handle);
      return { file, name, entry, requested_at: raw.requested_at, ...(member ? { problem: 'already on the team as ' + member.display_name } : {}) };
    } catch (error) {
      return { file, name, problem: error.message };
    }
  });
}

function removeRequest(root, request) {
  if (path.dirname(request.file) !== requestsDir(root)) throw new Error('Not a request file: ' + request.file);
  fs.rmSync(request.file, { force: true });
}

const splitList = text => (text ?? '').split(',').map(item => item.trim()).filter(Boolean);

// Add glossary keys, approved AI clients and decision routes to the shared manifest.
function planTeamSettings(manifest, { feature = [], release = [], work_items = [], work_item_formats = [], ai_clients = [], authorities = [],
  add_curators = [], remove_curators = [], knowledge } = {}) {
  const next = structuredClone(manifest);
  if (work_item_formats.length) next.glossary.work_item_formats ??= [];
  const add = (list, values) => {
    for (const value of values) if (!list.includes(value)) list.push(plainText(value, 'Key'));
  };
  add(next.glossary.feature, feature);
  add(next.glossary.release, release);
  add(next.glossary.work_items, work_items);
  if (work_item_formats.length) add(next.glossary.work_item_formats, work_item_formats);
  add(next.allowed_ai_clients, ai_clients);
  for (const authority of authorities) {
    const route = {
      scope: plainText(authority.scope, 'Decision scope'), responsible: authority.responsible,
      delegation: plainText(authority.delegation, 'What they approve'),
      canonical_source: plainText(authority.canonical_source, 'Where the decision is recorded'),
      ...(authority.delegates?.length ? { delegates: authority.delegates } : {}),
    };
    const index = next.decision_authorities.findIndex(item => item.scope === route.scope);
    if (index === -1) next.decision_authorities.push(route);
    else {
      setResponsible(next.decision_authorities[index], route.responsible);
      Object.assign(next.decision_authorities[index], route);
    }
  }
  if (knowledge) next.knowledge = knowledge;
  if (add_curators.length || remove_curators.length) {
    if (!wikiSettings(next)) throw new Error('This team has no wiki yet. Create it with ctx wiki init.');
    for (const handle of remove_curators) if (!next.knowledge.curators.includes(handle)) throw new Error(handle + ' is not a wiki curator');
    next.knowledge.curators = [...new Set([...next.knowledge.curators, ...add_curators])].filter(handle => !remove_curators.includes(handle));
  }
  validateManifest(next);
  validateWiki(next);
  const curators = { before: wikiSettings(manifest)?.curators ?? [], after: wikiSettings(next)?.curators ?? [] };
  const added = key => next.glossary[key].filter(item => !manifest.glossary[key].includes(item));
  const summary = [
    ...added('feature').map(item => 'Add feature ' + item), ...added('release').map(item => 'Add release ' + item),
    ...added('work_items').map(item => 'Add work item ' + item),
    ...(next.glossary.work_item_formats ?? []).filter(item => !(manifest.glossary.work_item_formats ?? []).includes(item))
      .map(item => 'Accept ' + workItemFormats[item].label + ' work items, such as ' + workItemFormats[item].example),
    ...next.allowed_ai_clients.filter(item => !manifest.allowed_ai_clients.includes(item)).map(item => 'Approve AI assistant ' + item),
    ...next.decision_authorities.filter(item => !manifest.decision_authorities.some(old => jsonWrite(old) === jsonWrite(item)))
      .map(item => 'Decision ' + item.scope + ': ' + item.responsible + ' approves ' + item.delegation + ' (recorded in ' + item.canonical_source + ')'),
    ...(knowledge ? ['Create the domain wiki in knowledge/, in ' + knowledge.language] : []),
    ...curators.after.filter(item => !curators.before.includes(item)).map(item => 'Add wiki curator ' + item),
    ...curators.before.filter(item => !curators.after.includes(item)).map(item => 'Remove wiki curator ' + item),
  ];
  return { before: manifest, next, summary, changed: jsonWrite(next) !== jsonWrite(manifest) };
}

function applyTeamSettings(root, plan) {
  assertManifestUnchanged(root, plan.before);
  atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(plan.next));
  // TEAM.md is generated once. Refresh it only while nobody has edited it.
  const guide = zonePath(root, 'TEAM.md');
  if (optionalRead(guide) === teamGuide(plan.before)) atomicWrite(guide, teamGuide(plan.next));
}

module.exports = {
  plainText, availableHandle, suggestHandle, memberEntry, planRequest, applyRequest, pendingRequests, removeRequest,
  splitList, planTeamSettings, applyTeamSettings,
};
