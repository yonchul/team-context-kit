'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { digest, jsonRead, jsonWrite, walk, optionalRead, inside } = require('./files');
const { version } = require('../package.json');

// The team keeps one copy of the kit code in <team>/.ctx/kit. The administrator publishes it with
// ctx upgrade --team, OneDrive delivers it, and every member runs that version without installing it.
const source = path.join(__dirname, '..');
const included = ['package.json', 'LICENSE', 'bin', 'lib', 'assets', 'fixtures'];
const kitDir = root => path.join(root, '.ctx', 'kit');
const kitBinary = root => path.join(kitDir(root), 'bin', 'ctx.js');
const indexFile = 'kit.json';

function kitFiles(from = source) {
  const files = [];
  for (const entry of included) {
    const full = path.join(from, entry);
    const stat = fs.statSync(full, { throwIfNoEntry: false });
    if (stat?.isDirectory()) files.push(...walk(full, { skip: name => path.basename(name).startsWith('.') }).map(file => entry + '/' + file));
    else if (stat?.isFile()) files.push(entry);
  }
  return files.sort();
}

// Compare kit versions such as 1.0.0, 1.0.0-beta.2. A release sorts after its prereleases.
function compareVersions(a, b) {
  const split = value => {
    const [core, pre] = String(value).split('-', 2);
    return { core: core.split('.').map(Number), pre: pre === undefined ? [] : pre.split('.') };
  };
  const left = split(a);
  const right = split(b);
  for (let i = 0; i < 3; i++) {
    const difference = (left.core[i] || 0) - (right.core[i] || 0);
    if (difference) return Math.sign(difference);
  }
  if (!left.pre.length || !right.pre.length) return Math.sign(right.pre.length - left.pre.length);
  for (let i = 0; i < Math.max(left.pre.length, right.pre.length); i++) {
    const x = left.pre[i];
    const y = right.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const numeric = /^\d+$/.test(x) && /^\d+$/.test(y);
    const difference = numeric ? Number(x) - Number(y) : x.localeCompare(y);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

// Copy the running kit into the team folder. The index is written last, and the new folder replaces the
// old one in one rename, so a member never runs a half-written copy.
function installKit(root) {
  const parent = path.join(root, '.ctx');
  fs.mkdirSync(parent, { recursive: true });
  const staging = path.join(parent, 'kit-' + randomUUID() + '.pending');
  const files = {};
  try {
    for (const file of kitFiles()) {
      const bytes = fs.readFileSync(path.join(source, file));
      fs.mkdirSync(path.dirname(path.join(staging, file)), { recursive: true });
      fs.writeFileSync(path.join(staging, file), bytes);
      files[file] = digest(bytes);
    }
    fs.writeFileSync(path.join(staging, indexFile), jsonWrite({ schema_version: 1, version, files }));
    const target = kitDir(root);
    const retired = path.join(parent, 'kit-' + randomUUID() + '.old');
    if (fs.existsSync(target)) fs.renameSync(target, retired);
    fs.renameSync(staging, target);
    fs.rmSync(retired, { recursive: true, force: true });
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  return { dir: kitDir(root), version, files: Object.keys(files).length };
}

// The team copy is usable only when every file it lists has arrived intact.
function teamKit(root) {
  const dir = kitDir(root);
  let index;
  try {
    const raw = optionalRead(path.join(dir, indexFile));
    if (raw === undefined) return { ok: false, version: null, problem: 'missing' };
    index = jsonRead(raw);
  } catch {
    return { ok: false, version: null, problem: 'unreadable index' };
  }
  if (typeof index?.version !== 'string' || !index.files || typeof index.files !== 'object') {
    return { ok: false, version: null, problem: 'unreadable index' };
  }
  for (const [file, expected] of Object.entries(index.files)) {
    const full = path.join(dir, file);
    if (!inside(dir, full)) return { ok: false, version: index.version, problem: 'unsafe path ' + file };
    const bytes = optionalRead(full, null);
    if (bytes === undefined) return { ok: false, version: index.version, problem: 'missing ' + file };
    if (digest(bytes) !== expected) return { ok: false, version: index.version, problem: 'changed ' + file };
  }
  return { ok: true, version: index.version, files: Object.keys(index.files).length };
}

const runningFromTeam = root => inside(kitDir(root), __dirname);

// What a personal zone needs before other work: compare its templates with the team manifest.
function zoneState({ zoneVersion, teamVersion, running = version, kit }) {
  const order = compareVersions(zoneVersion, teamVersion);
  if (order === 0) return { action: 'none' };
  if (order > 0) {
    return { action: 'contact_admin', reason: 'Your zone uses kit ' + zoneVersion + ', newer than the team manifest (' + teamVersion + '). Ask the administrator to run ctx upgrade --team.' };
  }
  if (running === teamVersion) {
    return { action: 'upgrade', reason: 'The team moved to kit ' + teamVersion + ' and your zone uses ' + zoneVersion + '.', command: 'ctx upgrade' };
  }
  return {
    action: 'wait_for_sync',
    reason: 'The team moved to kit ' + teamVersion + ', but its copy in .ctx/kit is ' + (kit?.ok ? kit.version : 'not complete (' + (kit?.problem ?? 'missing') + ')') +
      ' on this computer. Wait until OneDrive shows Up to date, then try again.',
  };
}

module.exports = { kitDir, kitBinary, kitFiles, installKit, teamKit, compareVersions, runningFromTeam, zoneState, version };
