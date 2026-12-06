'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { manifestAt } = require('./model');

// Folders that never hold a team root, or that hold the inside of one.
const skipped = new Set(['node_modules', 'members', 'archive', 'requests']);

// Windows keeps the folder of every synced library in the registry, such as C:\Users\anna\Contoso.
function windowsMountPoints() {
  const result = spawnSync('reg', ['query', 'HKCU\\Software\\SyncEngines\\Providers\\OneDrive', '/s', '/v', 'MountPoint'],
    { encoding: 'utf8', timeout: 5000, windowsHide: true });
  if (result.status !== 0) return [];
  return result.stdout.split(/\r?\n/).map(line => line.match(/^\s*MountPoint\s+REG_\w+\s+(.+?)\s*$/)?.[1]).filter(Boolean);
}

// The folders where OneDrive and other sync clients keep libraries on this computer.
// CTX_DISCOVERY_ROOTS replaces them, separated like PATH.
function syncLocations({ env = process.env, home = os.homedir(), platform = process.platform } = {}) {
  if (env.CTX_DISCOVERY_ROOTS !== undefined) return env.CTX_DISCOVERY_ROOTS.split(path.delimiter).filter(Boolean).map(item => path.resolve(item));
  const list = [env.OneDriveCommercial, env.OneDrive, env.OneDriveConsumer];
  const subfolders = (dir, accept) => {
    try {
      return fs.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory() && accept(entry.name)).map(entry => path.join(dir, entry.name));
    } catch {
      return [];
    }
  };
  // macOS: ~/Library/CloudStorage/OneDrive-<Organization> and OneDrive-SharedLibraries-<Organization>.
  list.push(...subfolders(path.join(home, 'Library', 'CloudStorage'), () => true));
  // Older macOS clients and Windows shortcuts: ~/OneDrive - <Organization>.
  list.push(...subfolders(home, name => /^onedrive\b/i.test(name)));
  if (platform === 'win32') list.push(...windowsMountPoints());
  return [...new Set(list.filter(Boolean).map(item => path.resolve(item)))];
}

// Look a few folders deep for team manifests. Listing a folder does not download its files;
// only the small manifest.json of a candidate is read.
function findTeams({ locations = syncLocations(), depth = 3, budget = 4000 } = {}) {
  const found = new Map();
  let visits = 0;
  const visit = (dir, level) => {
    if (++visits > budget) return;
    if (fs.existsSync(path.join(dir, 'manifest.json'))) {
      try {
        const manifest = manifestAt(dir);
        const root = fs.realpathSync(dir);
        found.set(root, { root, name: manifest.context_name, provider: manifest.storage.provider, team_id: manifest.team_id });
        return;
      } catch { /* Not a team manifest. */ }
    }
    if (level >= depth) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && !skipped.has(entry.name)) visit(path.join(dir, entry.name), level + 1);
    }
  };
  for (const location of locations) visit(location, 0);
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name) || a.root.localeCompare(b.root));
}

module.exports = { syncLocations, findTeams };
