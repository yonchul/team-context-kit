'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { jsonRead, jsonWrite, optionalRead, atomicWrite, object, walk, zonePath } = require('./files');
const { validateManifest } = require('./model');
const { markdownPaths, isRecord, splitFrontMatter } = require('./records');
const { planManagedUpgrade } = require('./lifecycle');
const { zoneFiles } = require('./templates');

function legacyReader(file) {
  // The converter uses an explicitly supplied, trusted copy from a previous kit.
  const parser = require(path.resolve(file));
  if (typeof parser.load !== 'function' || !parser.JSON_SCHEMA) throw new Error('Expected the previous kit’s bundled YAML parser');
  return text => parser.load(text, { schema: parser.JSON_SCHEMA, maxDepth: 50 });
}

function conversion(base) {
  const changes = new Map();
  const read = relative => optionalRead(zonePath(base, relative));
  function change(relative, after) {
    const before = read(relative);
    if (before !== after) changes.set(relative, { relative, before, after });
  }
  return { base, read, change, changes };
}

function replaceSidecar(plan, from, to, value) {
  const existing = plan.read(to);
  const target = jsonWrite(value);
  if (existing !== undefined && jsonWrite(jsonRead(existing)) !== target) {
    throw new Error('Conflicting JSON already exists at ' + to);
  }
  if (existing === undefined) plan.change(to, target);
  plan.change(from, undefined);
}

function planTeam(root, parse) {
  const plan = conversion(root);
  const yaml = plan.read('manifest.yaml');
  if (yaml === undefined) return plan;
  replaceSidecar(plan, 'manifest.yaml', 'manifest.json', validateManifest(parse(yaml)));
  return plan;
}

function convertFrontMatter(text, parse, relative) {
  try {
    const parts = splitFrontMatter(text);
    if (!parts) return text;
    if (parts.payload.trimStart().startsWith('{')) {
      try {
        if (object(jsonRead(parts.payload))) return text;
      } catch {
        // A legacy YAML flow mapping can start with a brace too.
      }
    }
    const data = parse(parts.payload);
    if (!object(data)) throw new Error('record metadata must be an object');
    const header = '---\n' + jsonWrite(data) + '---\n';
    return parts.bom + header.replaceAll('\n', parts.newline) + parts.body;
  } catch (error) {
    throw new Error(relative + ': ' + error.message);
  }
}

function planZone(context, parse) {
  const { manifest, member, zone } = context;
  const plan = conversion(zone);
  const yaml = plan.read('.ctx-zone.yaml');
  if (yaml === undefined) return plan;
  const identity = parse(yaml);
  const { changes, conflicts, next } = planManagedUpgrade(context, identity);
  if (conflicts.length) {
    throw new Error('Review managed block conflicts before migration:\n' +
      conflicts.map(item => item.file + ': ' + item.reason).join('\n'));
  }
  for (const change of changes) plan.change(change.relative, change.after);

  const records = markdownPaths(zone).filter(file => isRecord(file) && !/(?:^|\/)README\.md$/i.test(file));
  const templates = walk(zonePath(zone, 'templates')).filter(file => /\.md$/i.test(file)).map(file => 'templates/' + file);
  for (const file of [...records, ...templates]) {
    const text = plan.read(file);
    plan.change(file, convertFrontMatter(text, parse, file));
  }

  const seen = plan.read('context/peers-seen.yaml');
  if (seen !== undefined) {
    const state = parse(seen);
    if (state?.schema_version !== 1 || !object(state.peers) || !Object.values(state.peers).every(object)) {
      throw new Error('Invalid context/peers-seen.yaml');
    }
    // Any in-flight scan points at a YAML snapshot. Keep the last fully reviewed SHA.
    for (const peer of Object.values(state.peers)) delete peer.pending;
    replaceSidecar(plan, 'context/peers-seen.yaml', 'context/peers-seen.json', state);
  }

  for (const [file, contents] of zoneFiles(manifest, member)) {
    if (file === 'scripts/check_context.js' || file.startsWith('scripts/lib/')) plan.change(file, contents.toString());
    if (file === 'context/peers-seen.json' && seen === undefined && plan.read(file) === undefined) {
      plan.change(file, contents);
    }
  }
  plan.change('scripts/lib/js-yaml.cjs', undefined);
  plan.change('scripts/lib/js-yaml-LICENSE', undefined);
  replaceSidecar(plan, '.ctx-zone.yaml', '.ctx-zone.json', next);
  return plan;
}

function applyMigration(plan) {
  for (const change of plan.changes.values()) {
    if (plan.read(change.relative) !== change.before) throw new Error('File changed after preview: ' + change.relative);
  }
  for (const change of plan.changes.values()) {
    if (change.after !== undefined) {
      const file = zonePath(plan.base, change.relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      atomicWrite(file, change.after);
    }
  }
  for (const change of plan.changes.values()) {
    if (change.after === undefined) fs.unlinkSync(zonePath(plan.base, change.relative));
  }
}

module.exports = { legacyReader, planTeam, planZone, applyMigration };
