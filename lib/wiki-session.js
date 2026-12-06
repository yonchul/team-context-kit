'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { zonePath, optionalRead, atomicWrite, jsonRead, jsonWrite, object } = require('./files');
const { dateToday } = require('./records');
const { devicePaths } = require('./workspace');
const { git } = require('./git');
const { wikiDir, wikiSettings, isCurator, checkWiki, wikiIndex } = require('./wiki');

// Curators take turns: knowledge/.turn.json names the one at work. OneDrive delivers it with a delay, so it
// lowers the risk of two sessions at once, and the check at finish also looks for conflict copies.
const staleAfter = 8 * 60 * 60 * 1000;
const turnFile = root => zonePath(root, wikiDir + '/.turn.json');

function readTurn(root) {
  const text = optionalRead(turnFile(root));
  if (text === undefined) return undefined;
  try {
    const turn = jsonRead(text);
    if (object(turn) && typeof turn.handle === 'string' && typeof turn.id === 'string') return turn;
  } catch { /* reported as unknown below */ }
  return { id: 'unreadable', handle: 'unknown', started_at: undefined };
}

// The history lives on this computer, outside the synced folder: several writers would corrupt a shared .git.
function history(context, state) {
  const { dir } = devicePaths(context.root, context.manifest, context.member.handle, state);
  const knowledge = zonePath(context.root, wikiDir);
  const gitDir = path.join(dir, 'wiki.git');
  const run = (args, options = {}) => git(knowledge, ['--git-dir=' + gitDir, '--work-tree=' + knowledge, ...args], {
    ...options,
    config: ['user.name=ctx wiki', 'user.email=ctx@localhost', 'commit.gpgSign=false', 'core.autocrlf=false', 'core.safecrlf=false',
      'core.excludesFile=', 'core.quotePath=false', 'advice.addEmbeddedRepo=false', ...(process.platform === 'win32' ? ['core.longpaths=true'] : [])],
  });
  return {
    dir, session: path.join(dir, 'wiki-session.json'),
    prepare() {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      if (!fs.existsSync(path.join(gitDir, 'HEAD'))) run(['init', '-q', '--initial-branch=main']);
      fs.mkdirSync(path.join(gitDir, 'info'), { recursive: true });
      fs.writeFileSync(path.join(gitDir, 'info', 'exclude'), '/inbox/\n/originals/\n/.turn.json\n.DS_Store\ndesktop.ini\n.ctx-*.pending\n');
    },
    stage() {
      run(['add', '-A']);
      return run(['write-tree']).stdout.trim();
    },
    commit(message) {
      run(['add', '-A']);
      run(['commit', '-q', '--allow-empty', '-m', message]);
      return run(['rev-parse', 'HEAD']).stdout.trim();
    },
    run,
  };
}

function curatorContext(context) {
  const { manifest, member } = context;
  const settings = wikiSettings(manifest);
  if (!settings) throw new Error('This team has no wiki. The administrator creates it with ctx wiki init.');
  if (!isCurator(manifest, member.handle)) {
    throw new Error('Only wiki curators change the wiki: ' + settings.curators.join(', ') + '. Put documents into knowledge/inbox/, or ask the administrator to add you with ctx team.');
  }
  return settings;
}

function openSession(context, state) {
  curatorContext(context);
  const store = history(context, state);
  const turn = readTurn(context.root);
  const text = optionalRead(store.session);
  const session = text === undefined ? undefined : jsonRead(text);
  if (!turn) throw new Error('No open wiki session. Start one with ctx wiki start.');
  if (!session || session.id !== turn.id) {
    throw new Error(turn.handle === context.member.handle ? 'Your wiki session was started on another computer. Finish it there, or run ctx wiki start --take-over.'
      : 'The wiki session now belongs to ' + turn.handle + '. Talk to them before changing the wiki.');
  }
  return { store, turn, session };
}

function startSession(context, { state, takeOver = false, now = Date.now() } = {}) {
  const settings = curatorContext(context);
  const { root, manifest, member } = context;
  if (!fs.existsSync(zonePath(root, wikiDir))) throw new Error('The folder ' + wikiDir + '/ is missing. Wait for OneDrive to bring it.');
  const store = history(context, state);
  const turn = readTurn(root);
  if (turn) {
    let local;
    try { local = jsonRead(optionalRead(store.session) ?? '{}').id; } catch { /* a damaged session file is replaced */ }
    if (local === turn.id) return { turn, settings, resumed: true };
    const mine = turn.handle === member.handle;
    const started = Date.parse(turn.started_at);
    const free = mine || !isCurator(manifest, turn.handle) || Number.isNaN(started) || now - started > staleAfter;
    const who = mine ? 'You have an open wiki session on another computer' : turn.handle + ' is working on the wiki';
    const since = Number.isNaN(started) ? '' : ' since ' + new Date(started).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    if (!takeOver || !free) {
      throw new Error(who + since + '. ' + (free ? 'If that session is over, run ctx wiki start --take-over.' : 'Wait until they finish.'));
    }
  }
  store.prepare();
  // Everything already in the folder, including other curators' work, is the baseline. The diff at finish shows only this session.
  const base = store.commit('Before the session of ' + member.handle);
  const next = { schema_version: 1, id: randomUUID(), handle: member.handle, started_at: new Date(now).toISOString() };
  atomicWrite(store.session, jsonWrite({ id: next.id, base }));
  if (turn) atomicWrite(turnFile(root), jsonWrite(next));
  else fs.writeFileSync(turnFile(root), jsonWrite(next), { flag: 'wx' });
  return { turn: next, settings, resumed: false, replaced: turn?.handle };
}

function planFinish(context, { state } = {}) {
  const { store, turn, session } = openSession(context, state);
  const check = checkWiki(context.root, context.manifest);
  const tree = store.stage();
  const changes = store.run(['diff', '--cached', '--name-status', '--no-renames', '-z', session.base]).stdout.split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i < changes.length; i += 2) files.push({ action: { A: 'added', D: 'removed' }[changes[i]] ?? 'changed', path: changes[i + 1] });
  const diff = paths => store.run(['diff', '--cached', '--no-ext-diff', '--no-textconv', '--no-renames', session.base, '--', ...paths]).stdout;
  // finish writes index.md, so the preview shows the lines it will add and remove.
  const lines = text => text.split(/\r?\n/).filter(line => line.trim());
  const before = lines(optionalRead(zonePath(context.root, wikiDir + '/wiki/index.md')) ?? '');
  const after = lines(wikiIndex(check));
  const index = [...before.filter(line => !after.includes(line)).map(line => '- ' + line), ...after.filter(line => !before.includes(line)).map(line => '+ ' + line)];
  return { store, turn, session, check, tree, files, index, diff: diff(['wiki']), root: context.root, handle: context.member.handle };
}

function applyFinish(plan, { message, context, state }) {
  if (plan.check.errors.length) throw new Error('Fix the wiki errors first');
  const current = openSession(context, state);
  if (current.turn.id !== plan.turn.id || plan.store.stage() !== plan.tree) throw new Error('The wiki changed after the preview. Review it again.');
  if (plan.files.length) {
    const count = action => plan.files.filter(item => item.action === action).length;
    const log = zonePath(plan.root, wikiDir + '/wiki/log.md');
    atomicWrite(zonePath(plan.root, wikiDir + '/wiki/index.md'), wikiIndex(plan.check));
    atomicWrite(log, (optionalRead(log) ?? '# Log\n').trimEnd() + '\n\n## [' + dateToday() + '] ' + plan.handle + ' | ' + message + '\n\nFiles: ' +
      count('added') + ' added, ' + count('changed') + ' changed, ' + count('removed') + ' removed.\n');
    plan.store.commit(message);
  }
  fs.rmSync(turnFile(plan.root), { force: true });
  fs.rmSync(plan.store.session, { force: true });
}

// Drop this session's edits to pages and sources. They stay in the local history under refs/discarded/.
function cancelSession(context, plan, state) {
  const current = openSession(context, state);
  if (current.turn.id !== plan.turn.id || plan.store.stage() !== plan.tree) throw new Error('The wiki changed after the preview. Review it again.');
  if (plan.files.length) {
    const saved = plan.store.run(['commit-tree', plan.tree, '-p', plan.session.base, '-m', 'Discarded session']).stdout.trim();
    plan.store.run(['update-ref', 'refs/discarded/' + plan.turn.id, saved]);
    plan.store.run(['read-tree', '-u', '--reset', plan.session.base]);
  }
  fs.rmSync(turnFile(plan.root), { force: true });
  fs.rmSync(plan.store.session, { force: true });
}

module.exports = { readTurn, startSession, planFinish, applyFinish, cancelSession };
