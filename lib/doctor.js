'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { constants } = fs;
const { zonePath, optionalRead, digest, inside, object } = require('./files');
const { memberRelative } = require('./model');
const { pathBudget } = require('./workspace');
const { git, repo, status } = require('./git');
const { conflictCopies } = require('./check');
const { wikiDir, wikiSettings, isCurator, wikiConflicts } = require('./wiki');

function doctor(context, { reference, syncStatus, requireCloud = false } = {}) {
  const { root, manifest, zone, member } = context;
  const messages = [];
  const add = (level, area, detail) => messages.push({ level, area, detail });
  const test = (area, fn) => {
    try { fn(); } catch (error) { add('ERROR', area, error.message); }
  };
  test('paths', () => {
    for (const entry of pathBudget(root, zone, manifest)) {
      add(entry.ok ? 'OK' : 'ERROR', 'paths', entry.name + ' ' + entry.actual + '/' + entry.limit + ': ' + entry.file);
    }
  });
  test('Git', () => {
    const head = repo(zone);
    const remotes = git(zone, ['remote']).stdout.trim();
    if (remotes) add('ERROR', 'Git', 'Unexpected remotes: ' + remotes);
    git(zone, ['fsck', '--full']);
    add('OK', 'Git', 'fsck passed; HEAD ' + (head ?? 'unborn') + '; ' + status(zone).length + ' pending paths');
  });
  test('sync conflicts', () => {
    const names = conflictCopies(zone);
    if (names.length) for (const file of names) add('ERROR', 'sync conflicts', file + ' could be a conflict copy; compare versions.');
    else add('OK', 'sync conflicts', 'No filenames matched known conflict patterns');
  });
  test('local permissions', () => {
    fs.accessSync(zone, constants.R_OK | constants.W_OK | constants.X_OK);
    add('OK', 'local permissions', 'Own zone reports readable and writable');
    for (const peer of manifest.members.filter(item => item.handle !== member.handle && item.state !== 'archived')) {
      const directory = zonePath(root, memberRelative(peer));
      try {
        fs.accessSync(directory, constants.R_OK | constants.X_OK);
        const canWrite = [directory, path.join(directory, 'context', 'INDEX.md')].some(file => {
          try { fs.accessSync(file, constants.W_OK); return true; } catch { return false; }
        });
        if (canWrite) add('WARNING', 'local permissions', peer.handle + ' looks locally writable. Run the local agent write-denial smoke test and check effective SharePoint permissions separately.');
      } catch (error) {
        add('WARNING', 'local permissions', peer.handle + ': ' + error.code + '; verify allowed access and sync');
      }
    }
  });

  if (wikiSettings(manifest)) {
    test('wiki', () => {
      const knowledge = zonePath(root, wikiDir);
      if (!fs.existsSync(knowledge)) {
        add('WARNING', 'wiki', 'The folder ' + wikiDir + '/ is not on this computer. Check the OneDrive sync.');
        return;
      }
      const copies = wikiConflicts(knowledge);
      for (const file of copies) add('ERROR', 'wiki', file + ' could be a conflict copy; tell a wiki curator.');
      for (const entry of pathBudget(root, knowledge, manifest)) if (!entry.ok) add('ERROR', 'wiki', entry.name + ' ' + entry.actual + '/' + entry.limit + ': ' + entry.file);
      let writable = true;
      try { fs.accessSync(path.join(knowledge, 'wiki'), constants.W_OK); } catch { writable = false; }
      if (writable && manifest.storage.provider === 'sharepoint' && !isCurator(manifest, member.handle)) {
        add('WARNING', 'wiki', wikiDir + '/ looks locally writable. Only curators get Contribute there. Check effective SharePoint permissions.');
      } else if (!copies.length) add('OK', 'wiki', 'No filenames matched known conflict patterns');
    });
  }

  if (manifest.storage.provider === 'sharepoint') {
    test('team kit', () => {
      const kit = path.join(root, '.ctx');
      if (!fs.existsSync(kit)) {
        add('WARNING', 'team kit', 'No team copy of the kit in .ctx/ yet. The administrator runs ctx upgrade --team.');
        return;
      }
      try {
        fs.accessSync(kit, constants.W_OK);
        add('WARNING', 'team kit', '.ctx/ looks locally writable. Only library owners may write there: every member runs its code. Check effective SharePoint permissions.');
      } catch {
        add('OK', 'team kit', '.ctx/ is not writable for this account');
      }
    });
  }

  if (syncStatus != null &&!['up-to-date', 'pending', 'conflict', 'error'].includes(syncStatus)) {
    add('ERROR', 'OneDrive', 'sync status must be up-to-date, pending, conflict or error');
  } else if (syncStatus) {
    add(syncStatus === 'up-to-date' ? 'OK' : 'ERROR', 'OneDrive', 'Operator-observed sync status: ' + syncStatus);
  } else if (manifest.storage.provider === 'sharepoint') {
    add(requireCloud ? 'ERROR' : 'UNVERIFIED', 'OneDrive', 'Open the OneDrive tray, confirm Up to date, pin the zone, and inspect sync problems. Pass the observed --sync-status.');
  }

  if (reference) {
    test('cloud comparison', () => {
      const referencePath = fs.realpathSync(reference);
      if (inside(root, referencePath)) throw new Error('Use an independently obtained cloud reference outside the synced library');
      const data = JSON.parse(fs.readFileSync(referencePath, 'utf8'));
      if (!object(data) || data.team_id !== manifest.team_id || !Array.isArray(data.items) || !data.items.length) {
        throw new Error('Reference JSON requires the matching team_id and a nonempty items list');
      }
      for (const entry of data.items) {
        if (!object(entry) || !manifest.members.some(item => item.handle === entry.handle) ||
            typeof entry.path !== 'string' || !entry.path || path.isAbsolute(entry.path) ||
            typeof entry.cloud_item_id !== 'string' || !entry.cloud_item_id ||
            typeof entry.version !== 'string' || !entry.version || !/^[0-9a-f]{64}$/.test(entry.sha256)) {
          add('ERROR', 'cloud comparison', 'Each reference needs a roster handle, relative path, cloud_item_id, version and SHA-256.');
          continue;
        }
        try {
          const peer = manifest.members.find(item => item.handle === entry.handle);
          const bytes = optionalRead(zonePath(zonePath(root, memberRelative(peer)), entry.path), null);
          const matches = bytes !== undefined && digest(bytes) === entry.sha256;
          add(matches ? 'OK' : 'ERROR', 'cloud comparison', entry.handle + '/' + entry.path + ' at ' + entry.cloud_item_id +
            ' version ' + entry.version + (matches ? ' matches the supplied reference' : ' differs from the supplied cloud bytes or is absent'));
        } catch (error) { add('ERROR', 'cloud comparison', entry.handle + '/' + entry.path + ': ' + error.message); }
      }
    });
  } else if (manifest.storage.provider === 'sharepoint') {
    add(requireCloud ? 'ERROR' : 'UNVERIFIED', 'cloud comparison', 'In SharePoint open version history and download the intended cloud revision outside OneDrive. Compare its SHA-256 via --reference. Check Permissions and test a cloud write under both accounts.');
  }
  return { messages, ok: !messages.some(item => item.level === 'ERROR') };
}

module.exports = { doctor };
