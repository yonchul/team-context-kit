#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { createInterface } = require('node:readline/promises');
const { manifestAt, memberAt, memberRelative, teamRoot, ownZone } = require('../lib/model');
const { zonePath, jsonWrite, atomicWrite, nonempty, object } = require('../lib/files');
const {
  readInput, rosterFrom, planInit, applyInit, publicPaths, accessChecklist, planMember, applyMember, inspectJoin,
  applyJoin, planUpgrade, showDiff, applyUpgrade, offboardPlan, applyOffboard, assertManifestUnchanged,
} = require('../lib/lifecycle');
const { version } = require('../lib/templates');
const { devicePaths } = require('../lib/workspace');
const { checkZone, printCheck } = require('../lib/check');
const { doctor } = require('../lib/doctor');
const { alignment, search } = require('../lib/alignment');
const { planFinding, applyFinding } = require('../lib/finding');
const { newId } = require('../lib/records');
const { review, applyReview } = require('../lib/review');
const { archiveReport, planArchive, applyChanges, displayChanges } = require('../lib/archive');

const usage = `team-context-kit ${version}

Administration
  ctx init [--name NAME --parent DIR --config FILE --roster FILE] [--folder-slug SLUG] [--library-root] [--yes]
  ctx member add --member FILE [--root DIR] [--yes]
  ctx join --handle HANDLE --roster FILE [--root DIR --account EMAIL --tenant TENANT]
           [--state DIR --single-root --peer HANDLE] [--yes] [--initial-commit]
  ctx workspace-path [--handle HANDLE --root DIR --state DIR]
  ctx doctor [--root DIR --handle HANDLE --sync-status STATUS --reference FILE --require-cloud]
  ctx upgrade [--root DIR --handle HANDLE] [--team] [--replace-checker] [--yes]
  ctx migrate-json --legacy-parser FILE [--team --root DIR | --root DIR --handle HANDLE] [--yes]
  ctx migrate-json --legacy-parser FILE --input FILE
  ctx offboard --handle HANDLE --successor HANDLE [--root DIR]
               [--confirm-handoff --confirm-revocation --yes]

From your zone
  ctx check
  ctx new-id KIND [--date YYYY-MM-DD]
  ctx search TERM... [--peer HANDLE --limit N --state DIR]
  ctx alignment [--active FILE --term TERM --peer HANDLE --limit N --state DIR] [--ack SCAN_ID]
  ctx finding --input FILE [--state DIR] [--yes]
  ctx archive [--older-than DAYS --review-after DAYS --date YYYY-MM-DD]
  ctx archive --id ID... [--restore] [--yes]
  ctx review
  ctx review apply --review-id ID --action commit|stash --message TEXT --path FILE... --yes

Training
  ctx demo [--parent DIR --state DIR]
  ctx --version
`;

const strings = [
  'name', 'parent', 'config', 'roster', 'folder-slug', 'member', 'root', 'handle', 'state', 'account',
  'tenant', 'sync-status', 'reference', 'successor', 'date', 'limit', 'active', 'ack', 'input',
  'review-id', 'action', 'message', 'legacy-parser', 'older-than', 'review-after',
];
const booleans = [
  'yes', 'library-root', 'single-root', 'initial-commit', 'team', 'require-cloud',
  'confirm-handoff', 'confirm-revocation', 'help', 'version', 'restore', 'replace-checker',
];
const multiple = ['peer', 'term', 'path', 'id'];
const { values: options, positionals: args } = parseCli();
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
let prompt;

function parseCli() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        ...Object.fromEntries(strings.map(key => [key, { type: 'string' }])),
        ...Object.fromEntries(booleans.map(key => [key, { type: 'boolean' }])),
        ...Object.fromEntries(multiple.map(key => [key, { type: 'string', multiple: true }])),
      },
    });
  } catch (error) {
    console.error(error.message + '. Use ctx --help.');
    process.exit(1);
  }
}

function required(value, label) {
  if (!nonempty(value)) throw new Error('Provide ' + label);
  return value;
}

function print(data) {
  console.log(JSON.stringify(data, null, 2));
}

async function ask(question, fallback) {
  if (!interactive) return fallback;
  prompt ??= createInterface({ input: process.stdin, output: process.stdout });
  const value = await prompt.question(question + (fallback ? ' [' + fallback + ']' : '') + ' ');
  return value.trim() || fallback;
}

async function approved(question) {
  if (options.yes) return true;
  if (!interactive) {
    console.log('Preview only. Repeat with --yes to apply.');
    return false;
  }
  return /^(y|yes)$/i.test(await ask(question + ' [y/N]') ?? '');
}

async function init() {
  // Ask the human name first. Config and roster can then be reused after the preview.
  const name = required(options.name ?? await ask('What is the name of this context?'), '--name');
  const parent = options.parent ?? await ask('Existing parent directory or synchronized library root?', process.cwd());
  const configFile = options.config ?? await ask('Team configuration JSON path, or Enter to reuse a manifest?');
  const config = configFile ? readInput(configFile) : undefined;
  if (config && !object(config)) throw new Error('Team configuration must be a mapping');
  const rosterFile = options.roster ?? (!config?.members && await ask('Roster JSON path, or Enter to reuse a manifest?'));
  const roster = rosterFile ? rosterFrom(readInput(rosterFile)) : config?.members && rosterFrom(config);
  let slug = options['folder-slug'];
  let plan;
  for (;;) {
    try {
      plan = planInit({ name, parent: parent ?? process.cwd(), slug, libraryRoot: options['library-root'], config, roster });
      break;
    } catch (error) {
      if (!interactive || !/slug|occupied|already owns/.test(error.message)) throw error;
      console.error(error.message);
      slug = required(await ask('Choose a different ASCII folder slug, or press Enter to stop.'), 'a folder slug');
    }
  }
  print({
    context_name: plan.manifest.context_name, folder_slug: plan.manifest.folder_slug, root: plan.root,
    team_id: plan.manifest.team_id, provider: plan.manifest.storage.provider,
    decision_authorities: plan.manifest.decision_authorities, zones: publicPaths(plan.groups),
    access_checklist: accessChecklist(),
  });
  if (await approved('Create missing files and personal zones?')) {
    applyInit(plan);
    console.log('Bootstrap complete: ' + plan.root);
  }
}

function contextFromOptions() {
  if (!options.root && !options.handle) return ownZone(process.cwd());
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  const handle = options.handle ?? ownZone(process.cwd()).member.handle;
  const member = memberAt(manifest, handle);
  if (member.state === 'archived') throw new Error('The member is archived');
  return { root, manifest, member, zone: zonePath(root, memberRelative(member)) };
}

async function join() {
  if (interactive && !options.root) {
    try { teamRoot(process.cwd()); }
    catch { options.root = await ask('Synchronized team root path?'); }
  }
  if (interactive && !options.handle) {
    try { ownZone(process.cwd()); }
    catch { options.handle = await ask('Your roster handle?'); }
  }
  const context = contextFromOptions();
  if (context.manifest.storage.provider === 'sharepoint') {
    options.roster ??= await ask('Onboarding roster JSON path?');
    options.account ??= await ask('Verified signed-in corporate email?');
    options.tenant ??= await ask('Verified corporate tenant?');
  }
  const entry = options.roster
    ? rosterFrom(readInput(options.roster)).find(item => item.handle === context.member.handle)
    : context.manifest.storage.provider === 'local'
      ? { ...context.member, email: context.member.handle + '@example.test' }
      : undefined;
  if (!entry) throw new Error('Provide the onboarding --roster containing ' + context.member.handle);
  const selection = { ...options, single: options['single-root'], allowed: options.peer };
  if (selection.allowed) for (const handle of selection.allowed) memberAt(context.manifest, handle);
  const inspected = inspectJoin(context, entry, selection);
  const locations = devicePaths(context.root, context.manifest, context.member.handle, options.state);
  print({ zone: context.zone, account: entry.email, tenant: context.manifest.storage.tenant,
    ...inspected, workspace: locations.workspace, map: locations.map });
  console.log('Verify the account and tenant in OneDrive and SharePoint. Pin your zone and wait for sync.');
  if (!await approved('Configure local Git and create the VS Code workspace?')) return;
  const joined = applyJoin(context, entry, selection);
  print(joined);
  if (joined.changes.length) {
    if (options['initial-commit']) {
      const snapshot = review(context.zone);
      print(applyReview(context.zone, {
        id: snapshot.id, action: 'commit', message: 'Bootstrap personal context', paths: snapshot.files.map(file => file.path),
      }));
    } else {
      console.log('Review initial changes in Source Control and explicitly save the first commit before stashing.');
    }
  }
  console.log('Run the two-account workspace and permission smoke tests documented in docs/pilot.md.');
}

async function administer(command) {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  if (command === 'member') {
    const raw = readInput(required(options.member, '--member'));
    const entry = rosterFrom(Array.isArray(raw) || Array.isArray(raw?.members) ? raw : [raw]);
    if (entry.length !== 1) throw new Error('Supply exactly one new member');
    const plan = planMember(root, manifest, entry[0]);
    print({ zones: publicPaths([plan]), access_checklist: accessChecklist() });
    if (await approved('Create the personal zone and add the roster entry?')) applyMember(root, manifest, plan);
  } else if (command === 'offboard') {
    const plan = offboardPlan(root, manifest, required(options.handle, '--handle'), required(options.successor, '--successor'));
    print({
      member: plan.member.handle, successor: plan.next.handle, from: plan.from, to: plan.to,
      open_questions: plan.questions, decision_scopes: plan.authorities, delegated_scopes: plan.delegated,
      checklist: [
        'Transfer open questions with stable IDs and historical source locations to the successor.',
        'Reassign active decision authority and delegation in the manifest where required.',
        'Remove the departing member’s direct grants, group membership and old sharing links in SharePoint.',
        'After the move, inspect permissions at the archive path and verify retained versions and evidence links.',
      ],
    });
    if (options.yes && (!options['confirm-handoff'] || !options['confirm-revocation'])) {
      throw new Error('Confirm handoff and removal of SharePoint access with --confirm-handoff and --confirm-revocation');
    }
    if (await approved('Archive after completing the handoff and revoking cloud access?')) {
      if (!options['confirm-handoff'] && interactive && !/^yes$/i.test(await ask('Type yes to attest the handoff is complete.'))) return;
      if (!options['confirm-revocation'] && interactive && !/^yes$/i.test(await ask('Type yes to attest cloud access was removed.'))) return;
      applyOffboard(root, manifest, plan);
      console.log('Archived at ' + plan.to + '. Verify access and versions at the new cloud address.');
    }
  } else {
    if (manifest.template_version === version) { console.log('Team manifest already targets ' + version); return; }
    const file = zonePath(root, 'manifest.json');
    const next = { ...manifest, template_version: version };
    showDiff([{ relative: 'manifest.json', before: jsonWrite(manifest), after: jsonWrite(next) }]);
    if (await approved('Publish the kit version in the team manifest?')) {
      assertManifestUnchanged(root, manifest);
      atomicWrite(file, jsonWrite(next));
    }
  }
}

async function migrateJson() {
  const { legacyReader, planTeam, planZone, applyMigration } = require('../lib/migrate-json');
  const parse = legacyReader(required(options['legacy-parser'], '--legacy-parser pointing to a trusted copy from the previous kit'));
  if (options.input) {
    const data = parse(fs.readFileSync(path.resolve(options.input), 'utf8'));
    if (data === undefined) throw new Error('The input has no YAML document');
    print(data);
    return;
  }
  const start = fs.realpathSync(options.root ?? process.cwd());
  const root = teamRoot(start, { allowLegacy: true });
  let plan;
  if (options.team) {
    plan = planTeam(root, parse);
  } else {
    const manifest = manifestAt(teamRoot(root));
    const [container, fromPath] = path.relative(root, start).split(path.sep);
    const handle = required(options.handle ?? (['members', 'archive'].includes(container) ? fromPath : undefined), '--handle or run from the personal zone');
    const member = memberAt(manifest, handle);
    plan = planZone({ manifest, member, zone: zonePath(root, memberRelative(member)) }, parse);
  }
  if (!plan.changes.size) {
    console.log('No legacy files to convert in ' + plan.base);
    return;
  }
  print({
    directory: plan.base,
    files: [...plan.changes.values()].map(({ relative, before, after }) =>
      ({ path: relative, action: after === undefined ? 'remove' : before === undefined ? 'create' : 'update' })),
  });
  if (await approved('Apply the JSON migration?')) {
    applyMigration(plan);
    console.log('Converted to JSON. Review the changes before committing.');
  }
}

async function main() {
  if (options.version) { console.log(version); return; }
  if (options.help || !args.length) { console.log(usage); return; }
  const [command, subcommand] = args;
  if (command === 'init') return init();
  if (command === 'join') return join();
  if (command === 'migrate-json') return migrateJson();
  if (command === 'member' && subcommand === 'add' || command === 'offboard' || command === 'upgrade' && options.team) return administer(command);
  if (command === 'demo') {
    return print(require('../lib/demo').demo({ parent: options.parent, state: options.state }));
  }
  if (!['workspace-path', 'doctor', 'upgrade', 'check', 'new-id', 'search', 'alignment', 'finding', 'review', 'archive'].includes(command)) {
    throw new Error('Unknown command. Use ctx --help.');
  }
  const context = contextFromOptions();
  if (command === 'workspace-path') {
    console.log(devicePaths(context.root, context.manifest, context.member.handle, options.state).map);
  } else if (command === 'check') {
    process.exitCode = printCheck(checkZone(context));
  } else if (command === 'doctor') {
    const result = doctor(context, { reference: options.reference, syncStatus: options['sync-status'], requireCloud: options['require-cloud'] });
    for (const item of result.messages) console.log(item.level + ' [' + item.area + '] ' + item.detail);
    process.exitCode = result.ok ? 0 : 1;
  } else if (command === 'upgrade') {
    const plan = planUpgrade(context, { replaceChecker: options['replace-checker'] });
    showDiff([...plan.changes, ...plan.conflicts.filter(item => item.installed).map(item => ({
      relative: item.file, before: item.installed, after: item.replacement,
    }))]);
    for (const conflict of plan.conflicts) console.error(conflict.file + ': ' + conflict.reason);
    if (plan.conflicts.length) { process.exitCode = 1; return; }
    if (!plan.changes.length) { console.log('Managed blocks are current at ' + plan.version); return; }
    if (await approved('Apply the managed block update?')) applyUpgrade(plan);
  } else if (command === 'new-id') {
    console.log(newId(context.zone, subcommand, options.date));
  } else if (command === 'search') {
    print(search(context, { terms: args.slice(1), handles: options.peer, state: options.state,
      limit: options.limit === undefined ? undefined : Number(options.limit) }));
  } else if (command === 'alignment') {
    const active = options.active ? readInput(options.active) : {};
    if (!object(active) || ['topics', 'work_items', 'related'].some(key => active[key] != null &&
      (!Array.isArray(active[key]) || !active[key].every(nonempty)))) throw new Error('Active topic needs a mapping with lists for topics, work_items and related');
    print(alignment(context, { active, terms: options.term, handles: options.peer, state: options.state, ack: options.ack,
      limit: options.limit === undefined ? undefined : Number(options.limit) }));
  } else if (command === 'finding') {
    const plan = planFinding(context, readInput(required(options.input, '--input')), options);
    const { action, id, notify, reason } = plan;
    print({ action, id, notify, reason, ...(plan.moved ? { moved: plan.moved } : {}) });
    if (action !== 'skip') {
      showDiff(plan.changes ? displayChanges(plan.changes) : [{ relative: plan.relative, before: plan.before ?? '', after: plan.target }]);
      if (await approved('Save this finding in your zone?')) applyFinding(plan);
    }
  } else if (command === 'archive') {
    const days = value => value === undefined ? undefined : Number(value);
    const settings = { today: options.date, olderThan: days(options['older-than']), reviewAfter: days(options['review-after']) };
    if (!options.id) {
      if (options.restore) throw new Error('Name the archived records to restore with --id');
      print(archiveReport(context, settings));
      return;
    }
    const plan = planArchive(context, { ...settings, ids: options.id, restore: options.restore });
    print({ action: plan.action, moves: plan.moves });
    showDiff(displayChanges(plan.changes));
    if (await approved(plan.action === 'restore' ? 'Restore these records to their sections?' : 'Move these records to archive/?')) {
      applyChanges(context.zone, plan.changes);
      console.log('Done. Run the checker, review the diff and commit when ready.');
    }
  } else if (command === 'review') {
    if (subcommand === 'apply') {
      if (!['commit', 'stash'].includes(options.action)) throw new Error('Choose --action commit or stash');
      if (!await approved('Apply the selected reviewed paths?')) return;
      print(applyReview(context.zone, {
        id: required(options['review-id'], '--review-id'), action: options.action, message: options.message, paths: options.path,
      }));
    } else if (!subcommand) print(review(context.zone));
    else throw new Error('Use ctx review or ctx review apply');
  }
}

main().catch(error => {
  console.error('ctx: ' + error.message);
  process.exitCode = 1;
}).finally(() => prompt?.close());
