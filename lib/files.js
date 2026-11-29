'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
function jsonRead(text) {
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

function jsonWrite(value) {
  return JSON.stringify(value, null, 2) + '\n';
}

function inside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

function zonePath(root, relative) {
  const target = path.resolve(root, relative);
  if (!inside(root, target)) throw new Error('Path leaves the zone: ' + relative);
  let cursor = target;
  while (cursor !== root) {
    const stat = fs.lstatSync(cursor, { throwIfNoEntry: false });
    if (stat?.isSymbolicLink()) throw new Error('Symbolic link is outside the supported profile: ' + cursor);
    cursor = path.dirname(cursor);
  }
  return target;
}

function optionalRead(file, encoding = 'utf8') {
  try {
    return fs.readFileSync(file, encoding);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

function atomicWrite(file, bytes) {
  const temporary = path.join(path.dirname(file), '.ctx-' + randomUUID() + '.pending');
  try {
    fs.writeFileSync(temporary, bytes, { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function writeNew(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, bytes, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST' || !fs.lstatSync(file).isFile()) throw error;
    return false;
  }
  return true;
}

function walk(dir, options = {}, relative = '') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(dir, relative), { withFileTypes: true })) {
    const name = relative ? relative + '/' + entry.name : entry.name;
    if (options.skip?.(name, entry)) continue;
    if (entry.isDirectory()) out.push(...walk(dir, options, name));
    else if (entry.isFile()) out.push(name);
  }
  return out.sort();
}

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

module.exports = { jsonRead, jsonWrite, inside, zonePath, optionalRead, atomicWrite, writeNew, walk, digest, object, nonempty };
