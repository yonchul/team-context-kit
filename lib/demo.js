'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { planInit, applyInit, readInput, rosterFrom, applyJoin } = require('./lifecycle');
const { git, repo } = require('./git');
const { jsonWrite, atomicWrite, writeNew, zonePath } = require('./files');
const { memberRelative } = require('./model');
const { metadata, renderRecord } = require('./records');

const fixedDate = '2026-11-29';
const fixtures = path.join(__dirname, '..', 'fixtures');
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function seedZone(zone, member, pairs, side) {
  const rows = { sources: [], requirements: [] };
  for (const [i, pair] of pairs.entries()) {
    const [feature, release, scope, quote] = pair[side];
    const suffix = '20261129-000' + alphabet[i + 1];
    const keys = { feature, release, scope, topics: [feature], work_items: [feature === 'export' ? 'AB#42' : 'AB#97'] };
    const sourceId = 'SRC-' + suffix;
    const title = 'Synthetic note ' + pair.id + ' ' + side.toUpperCase();
    const source = {
      ...metadata('SRC', sourceId, member.handle, title, fixedDate), ...keys,
      source_type: 'meeting', author: member.display_name, event_date: fixedDate,
      captured_at: fixedDate, acquisition: 'Synthetic exercise fixture',
      source_version: 'demo-' + pair.id, source_locator: member.display_name + ' at 04:21', source_language: 'en',
    };
    const id = 'PRD-' + suffix;
    const record = { ...metadata('PRD', id, member.handle, 'Requirement ' + pair.id + ' ' + side.toUpperCase(), fixedDate),
      ...keys, source_ids: [sourceId] };
    for (const [dir, data, body] of [
      ['sources', source, '\n# ' + title + '\n\n## Permitted excerpt\n\n' + quote + '\n'],
      ['requirements', record, '\n# ' + record.title + '\n\n## Requirements\n\n' + quote +
        '\n\n## Evidence\n\n[' + sourceId + '](../sources/' + sourceId + '.md)\n'],
    ]) {
      writeNew(zonePath(zone, dir + '/' + data.id + '.md'), renderRecord(data, body));
      rows[dir].push('| [' + data.id + '](' + data.id + '.md) | ' + data.title + ' | ' + data.status + ' |');
    }
  }
  for (const [dir, contents] of Object.entries(rows)) fs.appendFileSync(zonePath(zone, dir + '/README.md'), contents.join('\n') + '\n');
  atomicWrite(zonePath(zone, 'context/PROJECT.md'), '# Synthetic export project\n\nCompare release requirements from the [requirements register](../requirements/README.md). Ask the product owner to confirm the release when it is unknown.\n');
  atomicWrite(zonePath(zone, 'context/HANDOFF.md'), '# Handoff\n\nLatest result: [Synthetic customer export requirements](../requirements/PRD-20261129-0001.md).\n\nOpen question: Which format applies to R1?\n\nNext: Run alignment with export and r1 as the active keys. Review both passages with your peer.\n\n## Peer review continuation\n\nNo cursor yet.\n');
  git(zone, ['add', '--all']);
  git(zone, ['commit', '-m', 'Add synthetic meeting and requirement examples']);
}

function demo({ parent, state } = {}) {
  const isolated = fs.realpathSync(fs.mkdtempSync(path.join(path.resolve(parent ?? os.tmpdir()), 'ctx-training-')));
  const config = readInput(path.join(fixtures, 'local-team.json'));
  const roster = rosterFrom(config);
  const pairs = readInput(path.join(fixtures, 'alignment-pairs.json'));
  const plan = planInit({ name: 'Export Training', parent: isolated, config, roster });
  applyInit(plan);
  const localState = path.resolve(state ?? path.join(isolated, 'device-state'));
  const workspaces = {};
  for (const [i, entry] of roster.entries()) {
    const member = plan.manifest.members.find(item => item.handle === entry.handle);
    const zone = zonePath(plan.root, memberRelative(member));
    const context = { root: plan.root, manifest: plan.manifest, member, zone };
    workspaces[member.handle] = applyJoin(context, entry, { state: localState, single: false, probeEditor: false }).workspace;
    seedZone(zone, member, pairs, i ? 'b' : 'a');
  }
  const anna = zonePath(plan.root, 'members/anna');
  const draft = zonePath(anna, 'requirements/PRD-20261129-0001.md');
  fs.appendFileSync(draft, '\n## Saved follow-up\n\nDraft: confirm whether the XLSX request was for the R1 customer audience.\n');
  const active = path.join(isolated, 'active.json');
  writeNew(active, jsonWrite({ id: 'PRD-20261129-0001', feature: 'export', release: 'r1', topics: ['export'], work_items: ['AB#42'] }));
  return {
    root: plan.root, device_state: localState, workspaces, active,
    anna_head: repo(anna), training_guide: path.join(__dirname, '..', 'docs', 'training.md'),
    hints: ['Open either generated workspace. In a fresh chat ask to resume the handoff.',
      'For CLI exercises set CTX_STATE_DIR to device_state or pass it with --state.'],
  };
}

module.exports = { demo };
