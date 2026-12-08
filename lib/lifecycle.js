'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const {
  optionalRead, zonePath, jsonRead, jsonWrite, atomicWrite, writeNew, digest, object,
} = require('./files');
const { validateManifest, validateMember, segment, slugify, memberAt, memberRelative, manifestAt } = require('./model');
const { version, zoneFiles, installZone, teamGuide, block, normalizeLF, managedFiles } = require('./templates');
const { pathBudget, writeWorkspace, editorVersion } = require('./workspace');
const { git, repo, status } = require('./git');
const { installKit, teamKit } = require('./kit');
const { isSkillPath, cleanChoices, removeEmptyFolders } = require('./skills');
const { wikiSettings, isCurator, validateWiki, installWiki } = require('./wiki');
const { dateToday } = require('./records');
const { handoverFiles, awaitsTakeover, scopesOf, closeTransition, dropDelegate, assignHandover } = require('./handover');

function rosterFrom(input) {
  const list = Array.isArray(input) ? input : input?.members;
  if (!Array.isArray(list)) throw new Error('Roster must be a JSON array or a mapping with members');
  const roster = list.map(item => validateMember(item, true));
  if (new Set(roster.map(member => member.handle)).size !== roster.length) throw new Error('Roster handles must be unique');
  if (new Set(roster.map(member => member.email.toLowerCase())).size !== roster.length) throw new Error('Assign one unique corporate account per member');
  return roster;
}

function readInput(file) {
  const filename = path.resolve(file);
  const content = fs.readFileSync(filename, 'utf8');
  try {
    return jsonRead(content);
  } catch (error) {
    throw new Error(filename + ': invalid JSON. ' + error.message);
  }
}

function assertVersion(manifest) {
  if (manifest.template_version !== version) {
    throw new Error('Team template version is ' + manifest.template_version + '. Use that kit version or publish a team upgrade before adding templates.');
  }
}

function publicMember({ handle, display_name, roles }) {
  return { handle, display_name, roles };
}

function planInit({ name, parent, slug, libraryRoot, config, roster }) {
  const holding = fs.realpathSync(parent);
  if (!fs.statSync(holding).isDirectory()) throw new Error('Parent must be an existing directory');
  const selected = fs.existsSync(zonePath(holding, 'manifest.json')) ? manifestAt(holding) : undefined;
  const sameContext = selected?.context_name === name;
  if (selected && !sameContext) throw new Error('A different context owns the selected parent directory: ' + holding);
  const targetSlug = segment(slug ?? (sameContext ? selected.folder_slug : slugify(name)), 48, 'Folder slug');
  const syncedRoot = libraryRoot || (config?.storage?.provider === 'sharepoint' && path.basename(holding).toLowerCase() === targetSlug);
  if (syncedRoot && path.basename(holding).toLowerCase() !== targetSlug) throw new Error('The selected library root must match the folder slug');
  const root = syncedRoot || (sameContext && targetSlug === selected.folder_slug) ? holding : zonePath(holding, targetSlug);
  const file = zonePath(root, 'manifest.json');
  let existing;
  let bytes;
  if (fs.existsSync(root)) {
    if (!fs.statSync(root).isDirectory()) throw new Error('The path is already occupied by a file: ' + root + '. Choose another folder slug.');
    bytes = optionalRead(file);
    if (bytes === undefined && fs.existsSync(zonePath(root, 'manifest.yaml'))) {
      throw new Error('Legacy YAML manifest at ' + root + '. Run ctx migrate-json --team from that directory.');
    }
    if (bytes === undefined && (!syncedRoot || fs.readdirSync(root).some(name => name !== '.DS_Store' && name !== 'desktop.ini'))) {
      throw new Error('The path is already occupied by an unknown folder: ' + root + '. Choose another folder slug.');
    }
    if (bytes !== undefined) {
      existing = validateManifest(jsonRead(bytes));
      if (existing.context_name !== name || existing.folder_slug !== targetSlug ||
          (config?.team_id && config.team_id !== existing.team_id) ||
          (config?.storage && (config.storage.provider !== existing.storage.provider ||
            config.storage.tenant !== existing.storage.tenant || config.storage.library_url !== existing.storage.library_url))) {
        throw new Error('A different context already owns ' + root + '. Choose another folder slug.');
      }
      assertVersion(existing);
    }
  }
  // A first setup needs only the storage location. Members, glossary and decision routes can follow
  // with ctx onboard and ctx team.
  if (!existing && !config) throw new Error('Provide the storage settings for the first setup');
  const manifest = existing ?? validateManifest({
    schema_version: 1, team_id: config.team_id ?? randomUUID(), context_name: name, folder_slug: targetSlug,
    storage: { ...config.storage, library_root: Boolean(syncedRoot) }, members: (roster ?? []).map(publicMember),
    decision_authorities: config.decision_authorities ?? [], glossary: { ...emptyGlossary(), ...config.glossary },
    allowed_ai_clients: config.allowed_ai_clients ?? [], template_version: version,
    ...(config.data_policy == null ? {} : { data_policy: config.data_policy }),
    ...(config.ai_configuration == null ? {} : { ai_configuration: config.ai_configuration }),
    ...(config.knowledge == null ? {} : { knowledge: config.knowledge }),
  });
  if (!existing) validateWiki(manifest);
  const groups = manifest.members.filter(item => item.state !== 'archived').map(member => {
    const zone = zonePath(root, memberRelative(member));
    const account = roster?.find(item => item.handle === member.handle)?.email ?? null;
    const files = withAccount(zoneFiles(manifest, member), account);
    validateZoneLocation(zone, manifest, member);
    const paths = pathBudget(root, zone, manifest, files.keys());
    return { member, zone, files, account, paths };
  });
  return { root, file, bytes, manifest, groups };
}

const requestsGuide = '# Access requests\n\nPeople who are not on the team yet ask to join with `ctx join`. ' +
  'The administrator reviews each request and approves or declines it with `ctx onboard`.\n';

const emptyGlossary = () => ({ feature: [], release: [], work_items: [] });

// The member's corporate account travels with their zone, so join needs no roster file.
function withAccount(files, email) {
  if (email) files.set('.ctx-zone.json', jsonWrite({ ...jsonRead(files.get('.ctx-zone.json')), account: email }));
  return files;
}

function validateZoneLocation(zone, manifest, member) {
  if (!fs.existsSync(zone)) return;
  const identity = zoneIdentity(zone);
  if (!identity && fs.existsSync(zonePath(zone, '.ctx-zone.yaml'))) {
    throw new Error('Legacy zone at ' + zone + '. Its owner can run ctx migrate-json from that zone.');
  }
  if (!identity || identity.team_id !== manifest.team_id || identity.handle !== member.handle) {
    throw new Error('Unknown or mismatched personal zone: ' + zone);
  }
}

function zoneIdentity(zone) {
  const raw = optionalRead(zonePath(zone, '.ctx-zone.json'));
  return raw === undefined ? null : jsonRead(raw);
}

function checkBudget(paths) {
  const over = paths.filter(item => !item.ok);
  if (over.length) throw new Error(over.map(item => item.name + ' path ' + item.actual + '/' + item.limit + ': ' + item.file).join('\n') +
    '\nSelect a shorter sync path, folder slug or handle.');
}

function publicPaths(groups) {
  return groups.map(({ member, zone, account, paths }) => ({ handle: member.handle, zone, account, paths, rights: { team: 'Read', member: 'Contribute' } }));
}

function accessChecklist() {
  return [
    'Library owner: preserve Owners, break inheritance on the dedicated library, remove broad Edit/Contribute, and grant the project group Read.',
    'For each zone, keep project Read, grant its listed corporate account Contribute, and inspect existing grants and sharing links.',
    'Give the project group Contribute on requests/ so people can ask to join with ctx join. Approve them with ctx onboard.',
    'Keep .ctx/ writable for library owners only: it holds the kit code that every member runs. The project group gets Read.',
    'Review site-level sharing policy with the site owner. Check effective permissions, version history and retention.',
    'Test two ordinary members both ways in local VS Code and in SharePoint. Record the results separately.',
  ];
}

function applyInit(plan) {
  for (const group of plan.groups) checkBudget(group.paths);
  if (plan.bytes === undefined && fs.existsSync(plan.file)) throw new Error('A manifest appeared after preview. Run init again.');
  if (plan.bytes !== undefined && optionalRead(plan.file) !== plan.bytes) throw new Error('The manifest changed after preview. Run init again.');
  if (!plan.manifest.storage.library_root && plan.bytes === undefined) fs.mkdirSync(plan.root);
  writeNew(plan.file, jsonWrite(plan.manifest));
  fs.mkdirSync(zonePath(plan.root, 'members'), { recursive: true });
  writeNew(zonePath(plan.root, 'TEAM.md'), teamGuide(plan.manifest));
  writeNew(zonePath(plan.root, 'requests/README.md'), requestsGuide);
  if (wikiSettings(plan.manifest)) installWiki(plan.root);
  // The team copy of the kit: members run it, and ctx upgrade --team replaces it.
  if (teamKit(plan.root).problem === 'missing') installKit(plan.root);
  for (const { zone, files, member } of plan.groups) {
    validateZoneLocation(zone, plan.manifest, member);
    const identity = zoneIdentity(zone);
    if (!identity || identity.template_version === version) installZone(zone, files);
  }
}

function planMember(root, manifest, entry) {
  assertVersion(manifest);
  const member = publicMember(validateMember(entry, true));
  const existing = manifest.members.find(item => item.handle === member.handle);
  if (existing && (existing.state === 'archived' || existing.display_name !== member.display_name || JSON.stringify(existing.roles) !== JSON.stringify(member.roles))) {
    throw new Error('Handle is already reserved in the roster: ' + member.handle);
  }
  const zone = zonePath(root, memberRelative(member));
  validateZoneLocation(zone, manifest, member);
  const files = withAccount(zoneFiles(manifest, member), entry.email);
  return { member, zone, files, paths: pathBudget(root, zone, manifest, files.keys()), account: entry.email, existing };
}

function applyMember(root, manifest, group) {
  checkBudget(group.paths);
  assertManifestUnchanged(root, manifest);
  validateZoneLocation(group.zone, manifest, group.member);
  const identity = zoneIdentity(group.zone);
  if (identity && identity.template_version !== version) throw new Error('Run the version-matched upgrade for this zone');
  installZone(group.zone, group.files);
  if (!group.existing) {
    manifest.members.push(group.member);
    atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(manifest));
  }
}

function assertManifestUnchanged(root, manifest) {
  if (digest(jsonWrite(manifestAt(root))) !== digest(jsonWrite(manifest))) {
    throw new Error('The manifest changed after preview. Review the current roster and retry.');
  }
}

// The account for join: an explicit roster wins, then the account stored in the zone at onboarding,
// then an address the member supplies. A supplied address cannot override the stored one.
function joinAccount(context, { roster, email } = {}) {
  const { member, manifest, zone } = context;
  if (roster) {
    const entry = roster.find(item => item.handle === member.handle);
    if (!entry) throw new Error('Provide the onboarding --roster containing ' + member.handle);
    return entry;
  }
  const stored = zoneIdentity(zone)?.account;
  if (stored && email && stored.toLowerCase() !== email.toLowerCase()) {
    throw new Error('The administrator registered ' + stored + ' for this zone. Ask them to correct it with ctx onboard.');
  }
  const address = stored ?? email;
  if (address) return validateMember({ ...publicMember(member), email: address }, true);
  if (manifest.storage.provider === 'local') return { ...publicMember(member), email: member.handle + '@example.test' };
  return undefined;
}

function inspectJoin(context, entry, options) {
  const { zone, manifest, member, root } = context;
  validateZoneLocation(zone, manifest, member);
  if (!zoneIdentity(zone)) throw new Error('The zone is missing on this device. Sync the library and pin it before join.');
  if (entry.handle !== member.handle || entry.display_name !== member.display_name) throw new Error('The supplied roster does not match this manifest member');
  if (manifest.storage.provider === 'sharepoint' && (options.account?.toLowerCase() !== entry.email.toLowerCase() ||
      options.tenant?.toLowerCase() !== manifest.storage.tenant.toLowerCase())) {
    throw new Error('Verify the signed-in corporate account and tenant, then provide matching --account and --tenant');
  }
  checkBudget(pathBudget(root, zone, manifest));
  const meta = zoneIdentity(zone);
  if (meta.git_initialized && !fs.existsSync(path.join(zone, '.git'))) {
    throw new Error('This zone previously initialized Git. Restore the synchronized .git directory before joining.');
  }
  const head = fs.existsSync(path.join(zone, '.git')) ? repo(zone) : null;
  if (fs.existsSync(path.join(zone, '.git'))) {
    if (git(zone, ['remote']).stdout.trim()) throw new Error('The repo has a remote. Inspect it before joining the beta profile.');
    git(zone, ['fsck', '--full']);
  }
  return { head, version: meta.template_version };
}

function applyJoin(context, entry, options) {
  const { zone } = context;
  const { head } = inspectJoin(context, entry, options);
  const identityPath = zonePath(zone, '.ctx-zone.json');
  const identity = zoneIdentity(zone);
  if (!fs.existsSync(path.join(zone, '.git'))) git(zone, ['init', '--initial-branch=main']);
  for (const [key, value] of [['user.name', entry.display_name], ['user.email', entry.email],
    ...(process.platform === 'win32' ? [['core.longpaths', 'true']] : [])]) git(zone, ['config', '--local', key, value]);
  if (!identity.git_initialized) atomicWrite(identityPath, jsonWrite({ ...identity, git_initialized: true }));
  writeNew(zonePath(zone, '.gitattributes'), '* text=auto eol=lf\n');
  const files = writeWorkspace(context, options);
  return { ...files, head, changes: head ? [] : status(zone), editor: options.probeEditor === false ? undefined : editorVersion() };
}

function planUpgrade(context, { replaceChecker = false, skills } = {}) {
  const identity = zoneIdentity(context.zone);
  const { changes, conflicts, next } = planManagedUpgrade(context, identity, skills ?? identity?.skills);
  // The standalone checker is kit code. Replace it only when the installed copy is a known kit version: the
  // baseline recorded in the zone, or for zones created before baselines, a file shipped by an earlier build.
  // Anything else may be an owner's edit and needs --replace-checker after reviewing the diff.
  const shipped = require('./checker-history.json').scripts;
  next.scripts = {};
  for (const [relative, contents] of zoneFiles(context.manifest, context.member)) {
    if (relative !== 'scripts/check_context.js' && !relative.startsWith('scripts/lib/')) continue;
    const after = contents.toString();
    const file = zonePath(context.zone, relative);
    const before = optionalRead(file);
    next.scripts[relative] = digest(after);
    if (before !== undefined && normalizeLF(before) === after) continue;
    const baseline = identity.scripts?.[relative];
    const known = before === undefined || (baseline ? digest(normalizeLF(before)) === baseline : (shipped[relative] ?? []).includes(digest(normalizeLF(before))));
    if (!known && !replaceChecker) {
      conflicts.push({ file: relative, installed: before, replacement: after,
        reason: (baseline ? 'installed checker was edited' : 'installed checker does not match a released kit version') +
          '; review the diff and repeat with --replace-checker to replace it' });
      continue;
    }
    changes.push({ file, relative, before, after });
  }
  if (!conflicts.length && jsonWrite(next) !== jsonWrite(identity)) {
    const file = zonePath(context.zone, '.ctx-zone.json');
    changes.push({ file, relative: '.ctx-zone.json', before: fs.readFileSync(file, 'utf8'), after: jsonWrite(next) });
  }
  return { changes, conflicts, version: identity.template_version, zone: context.zone };
}

function planManagedUpgrade(context, identity, choices = identity?.skills) {
  const { manifest, member, zone } = context;
  if (!identity || identity.team_id !== manifest.team_id || identity.handle !== member.handle || !object(identity.managed)) {
    throw new Error('Missing managed baseline in .ctx-zone.json');
  }
  if (manifest.template_version !== version) throw new Error('The manifest must advertise the target version before upgrading a personal zone.');
  const changes = [];
  const conflicts = [];
  const target = managedFiles(manifest, member, choices);
  const next = { ...identity, template_version: version, managed: {} };
  const kept = cleanChoices(choices);
  if (kept.added.length || kept.removed.length) next.skills = kept;
  else delete next.skills;
  for (const [relative, content] of target) {
    const file = zonePath(zone, relative);
    const replacement = block(content)[0];
    next.managed[relative] = digest(replacement);
    const text = optionalRead(file);
    // A file the zone does not have yet, such as a skill for a new role, is added.
    if (text === undefined) {
      changes.push({ file, relative, before: undefined, after: content });
      continue;
    }
    try {
      const installed = block(text)[0];
      if (digest(installed) !== identity.managed[relative] && installed !== replacement) {
        conflicts.push({ file: relative, reason: 'managed block was edited', installed, replacement });
        continue;
      }
      const lineEnding = text.includes('\r\n') ? '\r\n' : '\n';
      // A skill file belongs to the kit as a whole, so its front matter (name and description) is updated too.
      if (isSkillPath(relative)) {
        if (normalizeLF(text) !== content) changes.push({ file, relative, before: text, after: content.replaceAll('\n', lineEnding) });
        continue;
      }
      if (installed === replacement) continue;
      const old = installed.replaceAll('\n', lineEnding);
      const newBlock = replacement.replaceAll('\n', lineEnding);
      const start = text.indexOf(old);
      if (start < 0) throw new Error('mixed newline styles inside managed block');
      changes.push({ file, relative, before: text, after: text.slice(0, start) + newBlock + text.slice(start + old.length) });
    } catch (err) {
      conflicts.push({ file: relative, reason: err.message });
    }
  }
  // A skill the zone no longer gets, after a role change or ctx skills remove, is deleted unless the owner edited it.
  for (const relative of Object.keys(identity.managed)) {
    if (target.has(relative)) continue;
    if (!isSkillPath(relative)) {
      next.managed[relative] = identity.managed[relative];
      continue;
    }
    const file = zonePath(zone, relative);
    const text = optionalRead(file);
    if (text === undefined) continue;
    try {
      const installed = block(text)[0];
      if (digest(installed) !== identity.managed[relative]) {
        next.managed[relative] = identity.managed[relative];
        conflicts.push({ file: relative, installed, replacement: '', reason: 'this skill is no longer assigned to the zone, but it was edited. ' +
          'To keep the edit, copy it to my-skills/ under a name without ctx-, run ctx skills sync, then delete this file' });
        continue;
      }
    } catch (err) {
      next.managed[relative] = identity.managed[relative];
      conflicts.push({ file: relative, reason: err.message });
      continue;
    }
    changes.push({ file, relative, before: text, after: undefined });
  }
  return { changes, conflicts, next };
}

function showDiff(changes) {
  if (!changes.length) return;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-upgrade-'));
  try {
    const before = path.join(temp, 'previous');
    const after = path.join(temp, 'target');
    for (const change of changes) {
      if (change.before !== undefined) writeNew(path.join(before, change.relative), normalizeLF(change.before));
      if (change.after !== undefined) writeNew(path.join(after, change.relative), normalizeLF(change.after));
    }
    console.log(git(temp, ['diff', '--no-index', '--no-ext-diff', '--no-textconv', '--', 'previous', 'target'], { allow: [1] }).stdout);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function applyUpgrade(plan) {
  if (plan.conflicts.length) throw new Error('Resolve managed block conflicts before applying the upgrade');
  for (const change of plan.changes) {
    if (optionalRead(change.file) !== change.before) throw new Error('File changed after preview: ' + change.relative);
  }
  for (const change of plan.changes) {
    if (change.after === undefined) {
      fs.rmSync(change.file, { force: true });
      if (plan.zone) removeEmptyFolders(plan.zone, path.dirname(change.file));
      continue;
    }
    fs.mkdirSync(path.dirname(change.file), { recursive: true });
    atomicWrite(change.file, change.after);
  }
}

// The successor is the one named here, or the one ctx transition linked. Without either, the work stays open
// until ctx transition names somebody. finished: nobody continues it, and the records become history.
function offboardPlan(root, manifest, handle, successor, { finished = false, date = dateToday() } = {}) {
  const next = structuredClone(manifest);
  const member = memberAt(next, handle);
  const from = zonePath(root, 'members/' + handle);
  const to = zonePath(root, 'archive/' + handle);
  if (member.state === 'archived') throw new Error('The zone is already archived: ' + to);
  const heir = finished ? undefined : successor ?? member.transition?.to;
  const person = heir === undefined ? undefined : memberAt(next, heir);
  if (person && (person === member || person.state === 'archived')) throw new Error('Choose a different active successor');
  const linked = next.members.find(item => item.state !== 'archived' && item.transition?.to === handle);
  if (linked) {
    throw new Error(linked.display_name + ' is in transition to ' + member.display_name + '. First choose another person with ctx transition, or end it: ctx transition --from ' + linked.handle + ' --end');
  }
  const interrupted = !fs.existsSync(from) && fs.existsSync(to);
  const original = interrupted ? to : from;
  if (!fs.existsSync(original) || (!interrupted && fs.existsSync(to))) throw new Error('Source missing or archive path occupied');
  validateZoneLocation(original, manifest, member);
  const questions = optionalRead(zonePath(original, 'context/OPEN-QUESTIONS.md')) ?? '';
  const authorities = scopesOf(manifest, handle);
  const delegated = manifest.decision_authorities.filter(item => item.delegates?.includes(handle)).map(item => item.scope);
  const curator = isCurator(manifest, handle);
  if (curator) {
    const curators = next.knowledge.curators.filter(item => item !== handle);
    if (person && !curators.includes(person.handle)) curators.push(person.handle);
    if (!curators.length) throw new Error(handle + ' is the only wiki curator. Add another one first: ctx team --add-curator HANDLE');
    next.knowledge.curators = curators;
  }
  if (member.transition) closeTransition(next, member, date);
  delete member.last_transition;
  for (const route of next.decision_authorities) dropDelegate(route, handle, date);
  const files = handoverFiles(original).length;
  if (!finished) assignHandover(next, member, person, { files, since: date, date });
  // Records this member was still to take over go to the next person, or wait for one.
  const passed = next.members.filter(item => item.successor === handle && awaitsTakeover(root, manifest, item));
  for (const item of passed) {
    if (person) item.successor = person.handle;
    else delete item.successor;
  }
  member.state = 'archived';
  return { member, next: person, manifest: next, from, to, questions, authorities, delegated, curator, files, passed: passed.map(item => item.handle), finished, interrupted, date };
}

function applyOffboard(root, manifest, plan) {
  assertManifestUnchanged(root, manifest);
  const confirmed = offboardPlan(root, manifest, plan.member.handle, plan.next?.handle, { finished: plan.finished, date: plan.date });
  if (confirmed.questions !== plan.questions || confirmed.files !== plan.files) throw new Error('The folder changed after the preview. Wait until OneDrive shows Up to date and run ctx offboard again.');
  fs.mkdirSync(zonePath(root, 'archive'), { recursive: true });
  if (!confirmed.interrupted) fs.renameSync(plan.from, plan.to);
  atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(confirmed.manifest));
}

module.exports = {
  rosterFrom, readInput, planInit, applyInit, publicPaths, accessChecklist, planMember, applyMember,
  joinAccount, inspectJoin, publicMember, applyJoin, planUpgrade, planManagedUpgrade, showDiff, applyUpgrade, offboardPlan, applyOffboard,
  assertManifestUnchanged, zoneIdentity,
};
