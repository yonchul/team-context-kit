'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { digest, inside, atomicWrite, zonePath, optionalRead, walk } = require('./files');
const { memberRelative } = require('./model');
const { sections } = require('./records');
const { wikiDir, wikiSettings, isCurator } = require('./wiki');

function resolvedLocation(location) {
  const stat = fs.lstatSync(location, { throwIfNoEntry: false });
  return stat ? fs.realpathSync(location) : path.join(resolvedLocation(path.dirname(location)), path.basename(location));
}

function devicePaths(root, manifest, handle, state) {
  const base = resolvedLocation(path.resolve(state ?? process.env.CTX_STATE_DIR ?? path.join(os.homedir(), '.team-context-kit')));
  const syncLocations = [
    root, process.env.OneDrive, process.env.OneDriveCommercial, process.env.OneDriveConsumer,
    path.join(os.homedir(), 'Library', 'CloudStorage'),
  ].filter(Boolean).map(location => resolvedLocation(path.resolve(location)));
  if (syncLocations.some(dir => inside(dir, base))) throw new Error('Workspace state must be outside the synchronized library and OneDrive roots');
  const dir = path.join(base, manifest.folder_slug + '-' + digest(manifest.team_id).slice(0, 12), handle);
  return { dir, workspace: path.join(dir, handle + '.code-workspace'), map: path.join(dir, 'peers.json'), repos: path.join(dir, 'repos.json') };
}

function writeWorkspace(context, { state, single = false, allowed }) {
  const { root, manifest, member, zone } = context;
  const locations = devicePaths(root, manifest, member.handle, state);
  const peers = manifest.members.filter(item => item.handle !== member.handle && (!allowed || allowed.includes(item.handle)));
  const peerMap = Object.fromEntries(peers.map(item => [item.handle, zonePath(root, memberRelative(item))]));
  const teamFolder = zonePath(root, 'members');
  if (sections.has(member.handle) || ['context', 'archive', 'inbox', 'scripts', 'skills', 'rules', 'temp', 'templates', ...(wikiSettings(manifest) ? ['wiki', 'originals'] : [])].includes(member.handle) ||
      (allowed && manifest.members.some(item => item.handle !== member.handle && item.state !== 'archived' && !allowed.includes(item.handle)))) {
    single = true;
  }
  const folders = [{ name: 'My Context', path: zone }];
  if (!single) folders.push({ name: 'Team', path: teamFolder });
  // The domain wiki is read-only except the inbox. Curators write all of it, during their session.
  const knowledge = wikiSettings(manifest) ? zonePath(root, wikiDir) : undefined;
  if (knowledge && !single) folders.push({ name: 'Knowledge', path: knowledge });
  // Code repositories the owner linked on this computer (ctx repo add), open read-only for code checks.
  const repos = linkedRepos(locations);
  for (const repo of repos) folders.push({ name: 'Code: ' + path.basename(repo), path: repo });
  const glob = location => location.split(path.sep).join('/').replace(/[\[\]{}?*]/g, character => '[' + character + ']');
  // The rules cover the whole members/ folder instead of naming each peer, so a teammate added later
  // is read-only and kept out of editor search as soon as their folder syncs, without a new join.
  const readOnly = { [glob(teamFolder) + '/**']: true };
  for (const repo of repos) readOnly[glob(repo) + '/**'] = true;
  const writable = { [glob(zone)]: true, [glob(zone) + '/**']: true };
  if (knowledge) {
    readOnly[glob(knowledge) + '/**'] = true;
    writable[glob(knowledge) + (isCurator(manifest, member.handle) ? '/**' : '/inbox/**')] = true;
  }
  const search = {};
  if (!single) search[member.handle + '/**'] = true;
  // Archived records stay readable by path and through ctx search, but editor search shows current work first.
  search['archive/**'] = true;
  search['*/archive/**'] = true;
  if (knowledge) search['originals/**'] = true;
  const settingsPaths = ['AGENTS.md', 'CLAUDE.md', 'START-HERE.md', '.github', '.claude', '.agents', '.cursor', '.git', '.vscode', 'rules', 'scripts', 'skills', 'templates', 'temp', 'sources/attachments', 'my-skills'];
  for (const name of settingsPaths) {
    search['*/' + name] = true;
    search['*/' + name + '/**'] = true;
  }
  fs.mkdirSync(locations.dir, { recursive: true, mode: 0o700 });
  const json = value => JSON.stringify(value, null, 2) + '\n';
  const workspace = {
    folders,
    settings: {
      'chat.useNestedAgentsMdFiles': false,
      'chat.useClaudeMdFile': false,
      'chat.useCustomizationsInParentRepositories': false,
      'git.autoRepositoryDetection': false,
      'git.openRepositoryInParentFolders': 'never',
      'files.readonlyInclude': readOnly,
      'files.readonlyExclude': writable,
      'files.readonlyFromPermissions': true,
      'search.exclude': search,
      'search.followSymlinks': false,
    },
  };
  // selection "all": every teammate in the manifest is approved, including those added after this join.
  // selection "explicit": only the peers the owner named with --peer.
  const map = { schema_version: 1, team_id: manifest.team_id, owner: member.handle, root, zone, manifest: path.join(root, 'manifest.json'), guide: path.join(root, 'TEAM.md'), peers: peerMap, mode: single ? 'single' : 'multi', selection: allowed ? 'explicit' : 'all', repos, ...(knowledge ? { knowledge } : {}) };
  for (const [file, content] of [[locations.workspace, json(workspace)], [locations.map, json(map)]]) {
    if (optionalRead(file) !== content) atomicWrite(file, content);
  }
  return locations;
}

// Repositories are device-local: each computer keeps its own checkout paths, outside the synced library.
function linkedRepos(locations) {
  const bytes = optionalRead(locations.repos);
  if (!bytes) return [];
  const list = JSON.parse(bytes).repos;
  return Array.isArray(list) ? list.filter(item => typeof item === 'string' && path.isAbsolute(item)) : [];
}

function saveRepos(context, state, repos) {
  const { root, manifest, member } = context;
  const locations = devicePaths(root, manifest, member.handle, state);
  fs.mkdirSync(locations.dir, { recursive: true, mode: 0o700 });
  atomicWrite(locations.repos, JSON.stringify({ schema_version: 1, repos }, null, 2) + '\n');
}

function approvedPeers(context, state) {
  const { root, manifest, member, zone } = context;
  const file = devicePaths(root, manifest, member.handle, state).map;
  const bytes = optionalRead(file);
  if (!bytes) throw new Error('No device workspace map. Run ctx join first or pass the same --state used during join.');
  const map = JSON.parse(bytes);
  if (map.team_id !== manifest.team_id || map.owner !== member.handle || map.zone !== zone || map.root !== root ||
      !map.peers || typeof map.peers !== 'object') throw new Error('Workspace map belongs to another location or member. Run join again.');
  // Maps from earlier builds have no selection: a multi-root map approved every teammate.
  const everyone = map.selection === 'all' || (map.selection === undefined && map.mode === 'multi');
  const approved = {};
  for (const peer of manifest.members) {
    if (peer.handle === member.handle) continue;
    const actual = zonePath(root, memberRelative(peer));
    // The manifest is the roster: a teammate the administrator adds is approved without a new join.
    if (everyone) {
      approved[peer.handle] = actual;
      continue;
    }
    if (!Object.hasOwn(map.peers, peer.handle)) continue;
    // Offboarding moves a zone to archive/. Accept its former members/ path so that one departure
    // does not break search and evidence checks for every remaining member until they rejoin.
    const former = peer.state === 'archived' ? zonePath(root, 'members/' + peer.handle) : undefined;
    if (actual !== map.peers[peer.handle] && map.peers[peer.handle] !== former) {
      throw new Error('Peer path changed for ' + peer.handle + '. Run join again.');
    }
    approved[peer.handle] = actual;
  }
  // Keep the map file current for agents that read it directly.
  if (everyone && (JSON.stringify(map.peers) !== JSON.stringify(approved) || map.selection !== 'all')) {
    try {
      atomicWrite(file, JSON.stringify({ ...map, peers: approved, selection: 'all' }, null, 2) + '\n');
    } catch { /* A read-only state folder still answers from the manifest. */ }
  }
  return approved;
}

// Rewrite this device's workspace and map with the same choices the member made at join.
// Without a map the zone was never joined on this device, and there is nothing to refresh.
function refreshWorkspace(context, state) {
  const { root, manifest, member } = context;
  const bytes = optionalRead(devicePaths(root, manifest, member.handle, state).map);
  if (!bytes) return undefined;
  const map = JSON.parse(bytes);
  // A single-root map from an earlier build may hold a --peer choice: keep it.
  const explicit = map.selection === 'explicit' || (map.selection === undefined && map.mode === 'single');
  return writeWorkspace(context, { state, single: map.mode === 'single', allowed: explicit ? Object.keys(map.peers ?? {}) : undefined });
}

function pathBudget(root, zone, manifest, expected = []) {
  const counts = { local: 0, cloud: 0, segment: 0 };
  const labels = {};
  const limits = { local: process.platform === 'win32' ? 259 : 520, cloud: 400, segment: 255 };
  let library = '';
  if (manifest.storage.provider === 'sharepoint') {
    library = decodeURIComponent(new URL(manifest.storage.library_url).pathname).replace(/\/$/, '');
  }
  const cloudRoot = library + (manifest.storage.library_root === true ? '' : '/' + manifest.folder_slug);
  const candidates = new Set([
    ...expected, '.git/objects/ab/' + '0'.repeat(62),
    '.git/objects/pack/pack-' + '0'.repeat(64) + '.pack',
    'requirements/PRD-YYYYMMDD-XXXX-' + 'x'.repeat(60) + '.md',
  ]);
  if (fs.existsSync(zone)) for (const file of walk(zone)) candidates.add(file);
  for (const file of candidates) {
    const strings = {
      local: path.join(zone, file),
      cloud: library ? cloudRoot + '/' + path.relative(root, zone).split(path.sep).join('/') + '/' + file : '',
      segment: '',
    };
    const segment = strings.local.split(/[\\/]/).reduce((a, b) => a.length >= b.length ? a : b);
    strings.segment = segment;
    for (const [name, text] of Object.entries(strings)) {
      if (text.length <= counts[name]) continue;
      counts[name] = text.length;
      labels[name] = name === 'segment' ? text : file;
    }
  }
  const report = Object.keys(counts).filter(name => counts[name]).map(name => ({
    name, actual: counts[name], limit: limits[name], file: labels[name], ok: counts[name] <= limits[name],
  }));
  return report;
}

function editorVersion() {
  const commands = ['--version', '--list-extensions'];
  const results = commands.map(argument => spawnSync('code', [argument, ...(argument === '--list-extensions' ? ['--show-versions'] : [])],
    { encoding: 'utf8', timeout: 2500 }));
  return {
    version: results[0].stdout?.split(/\r?\n/).find(line => /^\d+\.\d+\.\d+/.test(line)) ?? 'unverified',
    copilot: (results[1].stdout ?? '').split(/\r?\n/).filter(line => /^github\.copilot(?:-chat)?@/i.test(line)),
  };
}

module.exports = { devicePaths, writeWorkspace, refreshWorkspace, approvedPeers, pathBudget, editorVersion, linkedRepos, saveRepos };
