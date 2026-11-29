'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function git(zone, args, { allow = [], encoding = 'utf8', config = [], input } = {}) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' };
  for (const key of Object.keys(env)) {
    if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|CONFIG.*|EXTERNAL_DIFF)$/.test(key)) delete env[key];
  }
  const result = spawnSync('git', [
    '--no-pager', '--no-optional-locks', '--literal-pathspecs',
    // Peer repos are read with their owner's .git/config. Neutralize settings that run programs:
    // fsmonitor hooks, commit hooks, and signature verification through gpg.program in git log.
    '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + (process.platform === 'win32' ? 'NUL' : '/dev/null'),
    '-c', 'log.showSignature=false',
    '-C', zone, ...config.flatMap(value => ['-c', value]), ...args,
  ], { encoding, env, input, maxBuffer: 32 * 1024 * 1024 });
  const stderr = result.stderr?.toString().trim();
  if (result.error || (result.status !== 0 && !allow.includes(result.status))) {
    throw new Error(result.error?.message ?? (stderr || 'git ' + args[0] + ' failed (exit ' + result.status + ')'));
  }
  return result;
}

function repo(zone) {
  const dotGit = fs.lstatSync(path.join(zone, '.git'), { throwIfNoEntry: false });
  if (!dotGit) throw new Error('Missing .git. Restore the synchronized history for an existing zone, or run first join for a new zone.');
  if (!dotGit.isDirectory()) throw new Error('Expected an independent .git directory in ' + zone);
  const top = git(zone, ['rev-parse', '--show-toplevel']).stdout.trim();
  if (fs.realpathSync(top) !== fs.realpathSync(zone)) throw new Error('Wrong Git root: ' + top);
  return git(zone, ['rev-parse', '--verify', 'HEAD'], { allow: [128] }).stdout.trim() || null;
}

function status(zone) {
  // A working-tree inspection can otherwise invoke a configured external clean filter.
  const filters = git(zone, ['config', '--null', '--name-only', '--get-regexp', '^filter[.]'], { allow: [1] })
    .stdout.split('\0').filter(Boolean);
  const config = [...new Set(filters.map(key => key.slice(0, key.lastIndexOf('.'))))]
    .flatMap(driver => ['clean=', 'smudge=', 'process=', 'required=false'].map(value => driver + '.' + value));
  // Zones have no submodules. Ignoring them keeps status from entering a peer-controlled nested repo.
  const parts = git(zone, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all'], { config })
    .stdout.split('\0').filter(Boolean);
  const items = [];
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i].slice(0, 2);
    const file = parts[i].slice(3);
    const from = /[RC]/.test(code) ? parts[++i] : undefined;
    items.push({ code, path: file, from });
  }
  return items;
}

module.exports = { git, repo, status };
