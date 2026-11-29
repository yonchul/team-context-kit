'use strict';

const fs = require('node:fs');
const { git, repo, status } = require('./git');
const { digest, zonePath, optionalRead } = require('./files');

function review(zone) {
  const head = repo(zone);
  const changes = status(zone);
  const staged = git(zone, ['diff', '--cached', '--binary', '--no-ext-diff', '--no-textconv']).stdout;
  const working = git(zone, ['diff', '--binary', '--no-ext-diff', '--no-textconv']).stdout;
  const files = changes.map(item => {
    const full = zonePath(zone, item.path);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    const bytes = stat?.isFile() ? optionalRead(full, null) : undefined;
    return {
      ...item, hash: bytes ? digest(bytes) : null, mode: stat?.mode,
      text: item.code === '??' && bytes && !bytes.includes(0) ? bytes.toString('utf8') : undefined,
    };
  });
  const payload = { head, files, staged, working };
  return { ...payload, id: digest(JSON.stringify(payload)) };
}

function applyReview(zone, { id, action, message, paths }) {
  if (!message?.trim() || !paths?.length) throw new Error('Supply a message and one or more exact --path values');
  const latest = review(zone);
  if (latest.id !== id) throw new Error('Working content or history changed since review. Show the updated recap before proceeding.');
  const selected = new Set(paths);
  for (const file of selected) {
    if (!latest.files.some(item => item.path === file || item.from === file)) throw new Error('Path was not a reviewed change: ' + file);
    zonePath(zone, file);
  }
  for (const item of latest.files) {
    if (item.from && selected.has(item.path) !== selected.has(item.from)) throw new Error('Select both sides of the rename: ' + item.from + ' and ' + item.path);
    if (/^(?:DD|AU|UD|UA|DU|AA|UU)$/.test(item.code)) throw new Error('Resolve Git conflicts before saving or stashing');
    if (selected.has(item.path) && item.code === 'AM') throw new Error('This path has partially staged content: ' + item.path + '. Review both diffs and finish via Source Control.');
    if (selected.has(item.path) && /^[MADRC][MD]$/.test(item.code)) throw new Error('Review the staged and unstaged parts of ' + item.path + ' and finish via Source Control.');
  }
  if (!latest.head && action === 'stash') throw new Error('Save the initial commit before stashing');
  if (action === 'commit') {
    const tracked = [...selected].filter(file => !latest.files.some(item => item.path === file && item.code === '??'));
    const added = [...selected].filter(file => !tracked.includes(file));
    if (added.length) git(zone, ['add', '--intent-to-add', '--', ...added]);
    git(zone, ['commit', '--only', '-m', message, '--', ...selected]);
    return { action, head: repo(zone), remaining: status(zone) };
  }
  if (action === 'stash') {
    // Git stash can temporarily mix index state into the stash. Leave it for Source Control
    // when another topic has staged edits.
    if (latest.files.some(item => !selected.has(item.path) && /^[MADRC]/.test(item.code))) {
      throw new Error('Another topic is staged. Save or unstage it with the owner in Source Control before stashing.');
    }
    const before = git(zone, ['rev-parse', '--verify', 'refs/stash'], { allow: [128] }).stdout.trim();
    git(zone, ['stash', 'push', '-u', '-m', message, '--', ...selected]);
    const after = git(zone, ['rev-parse', '--verify', 'refs/stash']).stdout.trim();
    const remaining = status(zone);
    const contents = git(zone, ['stash', 'show', '--include-untracked', '--name-status', '--no-ext-diff', '--no-textconv', after]).stdout;
    if (before === after || remaining.some(item => selected.has(item.path) || selected.has(item.from))) {
      throw new Error('Inspect the stash and selected paths in Source Control: ' + after);
    }
    return { action, stash: after, contents, remaining, restore: 'git stash apply ' + after };
  }
  throw new Error('Use commit or stash');
}

module.exports = { review, applyReview };
