#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { parseArgs } = require('node:util');
const { createInterface } = require('node:readline/promises');
const { manifestAt, validateManifest, memberAt, memberRelative, teamRoot, ownZone, workItemFormats } = require('../lib/model');
const { zonePath, jsonWrite, atomicWrite, nonempty, object, inside } = require('../lib/files');
const {
  readInput, rosterFrom, planInit, applyInit, publicPaths, accessChecklist, planMember, applyMember, joinAccount, inspectJoin, zoneIdentity,
  applyJoin, planUpgrade, showDiff, applyUpgrade, offboardPlan, applyOffboard, assertManifestUnchanged,
} = require('../lib/lifecycle');
const { version } = require('../lib/templates');
const { takenOver, awaitsTakeover, pendingTakeovers, scopesOf, planTransition, planEndTransition } = require('../lib/handover');
const { planTakeover, applyTakeover } = require('../lib/takeover');
const { devicePaths, refreshWorkspace, approvedPeers, linkedRepos, saveRepos } = require('../lib/workspace');
const {
  roleCatalog, matchRole, memberRoles, skillSet, cleanChoices, catalogNames, skillDescription, personalSkills, planPersonalSync, applyPersonalSync, agentDirs,
} = require('../lib/skills');
const { git, status } = require('../lib/git');
const { installKit, teamKit, kitBinary, compareVersions, runningFromTeam, zoneState } = require('../lib/kit');
const { checkZone, printCheck } = require('../lib/check');
const { doctor } = require('../lib/doctor');
const { alignment, search } = require('../lib/alignment');
const { planFinding, applyFinding } = require('../lib/finding');
const { newId } = require('../lib/records');
const { review, applyReview } = require('../lib/review');
const { archiveReport, planArchive, applyChanges, displayChanges } = require('../lib/archive');
const {
  plainText, availableHandle, suggestHandle, memberEntry, planRequest, applyRequest, pendingRequests, removeRequest,
  splitList, planTeamSettings, applyTeamSettings,
} = require('../lib/onboarding');
const { select, multiSelect, frame } = require('../lib/select');
const { findTeams } = require('../lib/discover');
const { memberStatus, teamStatus } = require('../lib/status');
const { wikiDir, wikiSettings, installWiki, accessSteps, inboxItems, checkWiki } = require('../lib/wiki');
const { readTurn, startSession, planFinish, applyFinish, cancelSession } = require('../lib/wiki-session');

const usage = `team-context-kit ${version}

Set up a team (each command asks its questions; every question also has a flag)
  ctx init        Create the team folder: name, storage, glossary and your own details
  ctx onboard     Add teammates one by one and answer access requests
  ctx team        Add glossary keys, decision owners and approved AI assistants
  ctx transition  Hand over somebody's work, for good or for a while
  ctx offboard    Somebody leaves: archive their folder and pass the work on
  ctx join        Connect yourself: pick your name, or ask to join
  ctx status      What this folder needs next: versions, joined, pending changes

  ctx init [--name NAME --parent DIR --provider local|sharepoint --library-url URL --tenant TENANT]
           [--feature KEY... --release KEY... --work-item-format azure-devops|jira|github --ai-client NAME...]
           [--display-name NAME --email EMAIL --role ROLE... --handle HANDLE]
           [--config FILE --roster FILE] [--folder-slug SLUG] [--library-root] [--join] [--json] [--yes]
  ctx onboard [--root DIR] [--display-name NAME --email EMAIL --role ROLE... --handle HANDLE]
              [--approve HANDLE... --decline HANDLE...] [--member FILE] [--json] [--yes]
  ctx team [--root DIR] [--feature KEY... --release KEY... --work-item-format FORMAT... --ai-client NAME...]
           [--scope SCOPE --responsible HANDLE --delegation TEXT --canonical-source TEXT] [--yes]
  ctx team --handle HANDLE --role ROLE... [--yes]   change a member's roles and with them their skills
  ctx team --add-curator HANDLE... --remove-curator HANDLE... [--yes]   who may change the domain wiki
  ctx wiki init [--curator HANDLE... --language NAME --rules TEXT] [--root DIR] [--yes]
                                                    create the optional domain wiki (ctx init --wiki does it at once)
  ctx transition --from HANDLE --to HANDLE [--temporary] [--decide] [--root DIR] [--yes]
  ctx transition --from HANDLE --display-name NAME --email EMAIL [--role ROLE... --handle HANDLE] [--yes]   to a new person
  ctx transition --from HANDLE --end [--yes]        the person is back, stays, or nobody continues the work
  ctx offboard --handle HANDLE [--successor HANDLE | --finished] [--root DIR] [--confirm-revocation] [--json] [--yes]
  ctx join [--root DIR --handle HANDLE --email EMAIL --account EMAIL --tenant TENANT --roster FILE]
           [--state DIR --single-root --peer HANDLE] [--initial-commit] [--open] [--json] [--yes]
  ctx join --request --display-name NAME --email EMAIL --role ROLE... [--handle HANDLE] [--root DIR] [--yes]

Administration
  ctx member add --member FILE [--root DIR] [--yes]   (same as ctx onboard --member FILE)
  ctx workspace-path [--handle HANDLE --root DIR --state DIR]
  ctx doctor [--root DIR --handle HANDLE --sync-status STATUS --reference FILE --require-cloud]
  ctx upgrade --team [--root DIR] [--yes]      publish the installed kit to the team
  ctx upgrade [--root DIR --handle HANDLE] [--replace-checker] [--commit] [--yes]
  ctx migrate-json --legacy-parser FILE [--team --root DIR | --root DIR --handle HANDLE] [--yes]
  ctx migrate-json --legacy-parser FILE --input FILE

From your zone or the team folder
  ctx status [--root DIR --handle HANDLE --state DIR] [--offline] [--json]

From your zone
  ctx check
  ctx new-id KIND [--date YYYY-MM-DD]
  ctx search TERM... [--peer HANDLE --limit N --state DIR]
  ctx alignment [--active FILE --term TERM --peer HANDLE --limit N --state DIR] [--ack SCAN_ID]
  ctx finding --input FILE [--state DIR] [--yes]
  ctx archive [--older-than DAYS --review-after DAYS --date YYYY-MM-DD]
  ctx archive --id ID... [--restore] [--yes]
  ctx takeover [--from HANDLE] [--json] [--yes]   copy the records of somebody whose work you continue
  ctx skills [--json]                    your roles, installed skills and the ones you can add
  ctx skills add|remove NAME... [--commit] [--yes]
  ctx skills sync                        copy your own skills from my-skills/ to the assistant folders
  ctx repo [add|remove PATH]             link a code repository on this computer, read-only in the workspace
  ctx wiki [status]                      who is working on the domain wiki and what waits in its inbox
  ctx wiki check [--json]                sources, quotations and links of the wiki
  ctx wiki start [--take-over]           curators: begin a session
  ctx wiki finish [--message TEXT --review-id ID] [--yes]   curators: check, show the changes and publish them
  ctx wiki cancel [--review-id ID] [--yes]                  curators: drop the changes of this session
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
  'display-name', 'email', 'provider', 'library-url', 'scope', 'responsible', 'delegation', 'canonical-source', 'language', 'rules', 'from', 'to',
];
const booleans = [
  'yes', 'library-root', 'single-root', 'initial-commit', 'team', 'require-cloud',
  'confirm-handoff', 'confirm-revocation', 'help', 'version', 'restore', 'replace-checker', 'json', 'request', 'open',
  'join', 'offline', 'commit', 'wiki', 'take-over',
  'temporary', 'permanent', 'decide', 'end', 'finished',
];
const multiple = ['peer', 'term', 'path', 'id', 'role', 'feature', 'release', 'work-item', 'work-item-format', 'ai-client', 'approve', 'decline',
  'curator', 'add-curator', 'remove-curator'];
// Members run the kit version the administrator published in <team>/.ctx/kit, not whatever is installed.
const delegated = delegateToTeamKit();
const { values: options, positionals: args } = delegated ? { values: {}, positionals: [] } : parseCli();
// CTX_INTERACTIVE=1 answers the questions from piped input, for scripted runs and tests.
const interactive = process.env.CTX_INTERACTIVE === '1' || Boolean(process.stdin.isTTY && process.stdout.isTTY);
let prompt;
let lines;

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

// When this computer's kit differs from the team's, run the team copy with the same arguments.
// The administrator's own publishing and the team view of ctx status keep the installed kit.
function delegateToTeamKit() {
  if (process.env.CTX_TEAM_KIT === '0') return false;
  let parsed;
  try {
    parsed = parseArgs({ strict: false, allowPositionals: true, options: { root: { type: 'string' }, handle: { type: 'string' } } });
  } catch {
    return false;
  }
  const { values, positionals: [command] } = parsed;
  if (!command || values.version || values.help || ['init', 'demo'].includes(command)) return false;
  if (command === 'upgrade' && values.team) return false;
  let root;
  let manifest;
  try {
    root = teamRoot(path.resolve(typeof values.root === 'string' ? values.root : process.cwd()));
    manifest = manifestAt(root);
  } catch {
    return false;
  }
  if (command === 'status' && typeof values.handle !== 'string' &&
      path.relative(root, fs.realpathSync(process.cwd())).split(path.sep)[0] !== 'members') return false;
  if (runningFromTeam(root) || manifest.template_version === version) return false;
  const kit = teamKit(root);
  if (!kit.ok || kit.version !== manifest.template_version) return false;
  const result = spawnSync(process.execPath, [kitBinary(root), ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, CTX_TEAM_KIT: '0' },
  });
  process.exitCode = result.status ?? 1;
  return true;
}

// Work in a zone waits until its templates match the team. ctx status says what to do.
function upgradeState(context) {
  const identity = zoneIdentity(context.zone);
  if (!identity) return { action: 'none' };
  return zoneState({ zoneVersion: identity.template_version, teamVersion: context.manifest.template_version, kit: teamKit(context.root) });
}

function assertZoneCurrent(context) {
  const state = upgradeState(context);
  if (state.action === 'none') return;
  throw new Error(state.reason + (state.action === 'upgrade' ? ' Run ctx upgrade first.' : ''));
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
  prompt ??= createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY && process.stdout.isTTY) });
  lines ??= prompt[Symbol.asyncIterator]();
  prompt.setPrompt(question + (fallback ? ' [' + fallback + ']' : '') + ' ');
  prompt.prompt();
  const { value, done } = await lines.next();
  if (done) throw new Error('Stopped before an answer to: ' + question);
  if (!process.stdin.isTTY) process.stdout.write('\n');
  return value.trim() || fallback;
}

const answerYes = (answer, defaultYes) => answer ? /^(y|yes)$/i.test(answer) : defaultYes;

// Approve a change: --yes applies, a run without a terminal only previews.
async function approved(question, defaultYes = false) {
  if (options.yes) return true;
  if (!interactive) {
    console.log('Preview only. Repeat with --yes to apply.');
    return false;
  }
  return answerYes(await ask(question + (defaultYes ? ' [Y/n]' : ' [y/N]')), defaultYes);
}

// An optional step offered in the wizard. Without a terminal the answer is no.
async function confirm(question, defaultYes = false) {
  if (!interactive) return false;
  return answerYes(await ask(question + (defaultYes ? ' [Y/n]' : ' [y/N]')), defaultYes);
}

// A flag answers the question. Without a terminal a missing flag is an error unless there is a default.
// In the wizard a wrong answer is explained and asked again.
async function askValid(question, { given, fallback, flag, parse, help }) {
  if (given !== undefined) return parse(given);
  if (!interactive) {
    if (fallback === undefined) throw new Error('Provide ' + flag);
    return parse(fallback);
  }
  hint(help);
  for (;;) {
    const answer = await ask(question, fallback);
    try {
      return parse(answer ?? '');
    } catch (error) {
      console.error('  ' + error.message);
    }
  }
}

// The framed notes shown above questions. Each says what the answer is for, with examples.
const notes = {
  name: ['Team name', ['The name everyone sees.', 'The folder gets a short ASCII version of it, such as acme-billing.']],
  parent: ['Where to create it', ['SharePoint: the folder where OneDrive synced the team library.', 'Local test: any folder.', 'Press Enter for the current folder.']],
  storage: ['Storage', ['SharePoint: the team shares one library and each person writes only to their own folder.',
    'This computer: try the kit alone. Nothing is shared.']],
  library: ['Library address', ['Open the library in the browser and copy the address bar.', 'Example: https://contoso.sharepoint.com/sites/Team/Context']],
  tenant: ['Microsoft 365 tenant', ['The organization OneDrive must be signed in to. Join checks it.', 'Press Enter for the suggestion.']],
  feature: ['Features', ['The parts of the product the team works on.', 'Every note is tagged with one, so notes about the same feature are compared across teammates.',
    'Examples: export, invoices, onboarding, payments', 'Press Enter to skip and add them later with ctx team.']],
  release: ['Releases', ['The deliveries the work is planned for.', 'A requirement for r1 is then not taken as a conflict with one for r2.',
    'Examples: r1, r2, mvp, 2026-q1, v1.4', 'Press Enter to skip and add them later with ctx team.']],
  tracker: ['Task tracker', ['Notes can link to tasks by their number.', 'Any number in the chosen format is accepted, so nobody lists tasks one by one.',
    'Add another tracker later with ctx team.']],
  assistants: ['AI assistants', ['Which assistants the team may use with project data.', 'The list goes into TEAM.md for everyone. The kit does not block other tools.']],
  self: ['Your own folder', ['Members get a personal folder for their own notes.', 'Answer no if you only administer the team.']],
  fullName: ['Full name', ['Shown to teammates and used as the author name of Git commits.']],
  email: ['Work email', ['The author email of Git commits.', 'For SharePoint, also the account that gets write access to the personal folder.']],
  role: ['Role', ['Tells teammates and the agent whom to ask about what, and picks the skills the assistant gets.',
    'Each listed role brings its own skills. Other roles get the core skills only. Several roles are fine.']],
  handle: ['Short name', ['The personal folder name and the prefix of record links, such as anna:PRD-20261129-0001.',
    'Lowercase letters, digits and hyphens. Press Enter to accept the suggestion.']],
  create: ['Check the summary', ['Nothing is written until you confirm.', 'Existing files are never overwritten.']],
  teammate: ['Add a teammate', ['Creates their personal folder and prints a message to send them.', 'They connect with ctx join on their own computer.']],
  request: ['Access request', ['Approve: creates their folder, as if you added them yourself.', 'Decline: removes the request.',
    'Decide later: keeps it for the next ctx onboard.']],
  who: ['Who are you?', ['Pick your name to connect your own folder on this computer.', 'Not on the list? Ask the administrator to add you.']],
  ask: ['Ask to join', ['Your request goes to the team administrator.', 'Once they approve it, run ctx join again and pick your name.']],
  setup: ['Set up this computer', ['Git keeps the history of your notes under your name and email.',
    'The VS Code workspace shows your folder, which you edit, and your teammates\' folders, which are read-only.',
    'VS Code opens when it is ready.']],
  commit: ['First commit', ['Saves the starter files as the first version of your notes.', 'Recommended: later changes are compared with it.']],
  connect: ['Connect yourself', ['Sets up Git and your VS Code workspace for your own folder now.', 'The same as running ctx join in your folder later.']],
  teams: ['Teams on this computer', ['Found in the folders OneDrive syncs.', 'Pick another folder if yours is not listed.']],
  teamPath: ['Team folder', ['The folder with manifest.json that OneDrive synced from the team library.',
    'On a Mac, drag the folder from Finder into this window to paste its path.']],
  settings: ['Team settings', ['Features and releases tag notes. A task tracker lets notes link to tasks.',
    'Decision owners say who approves what. Assistants go into TEAM.md.']],
  scope: ['Decision topic', ['A short key for an area of decisions.', 'Example: export-r1']],
  delegation: ['What they approve', ['Example: the R1 export format and its audience']],
  wiki: ['Domain wiki', ['Optional. A shared folder of reference knowledge: the domain, the customer, standards and terms.',
    'Curators give their assistant documents and links, and it writes the pages. Every assistant on the team reads them.',
    'You can add it later with ctx wiki init.']],
  wikiLanguage: ['Wiki language', ['The language of the pages. Documents may be in any language.', 'Press Enter for English.']],
  curators: ['Wiki curators', ['Who may change the wiki. Start with yourself and add others over time, for example a Business Analyst.',
    'Everyone else reads it and submits documents.']],
  transitionFrom: ['Hand over work', ['Links the person who leaves or is away with the one who takes over.',
    'Both keep working in their own folders. Nothing is copied yet.']],
  transitionTo: ['Who takes over', ['A new person gets a folder and a message to join, as in ctx onboard.', 'Somebody from the team keeps their own folder and role.']],
  transitionKind: ['For good or for a while', ['For good: run ctx offboard on the last day, and the records pass on.',
    'For a while: end it with ctx transition when the person is back.']],
  successor: ['Who takes over', ['Their assistant copies the records into their folder at the next session.',
    'Nobody yet: the records stay in everyone\'s comparisons until you choose a person.']],
  source: ['Where it is recorded', ['Where the approved decision lives.', 'Example: work item AB#101, or the requirements document']],
};

// A framed note above a question, shown only when the question is asked.
function hint(key) {
  if (!interactive || !notes[key]) return;
  const [title, text] = notes[key];
  console.log('\n' + frame(title, text, { columns: process.stdout.columns || 80, color: Boolean(process.stdout.isTTY) }));
}

// A framed message that is not tied to one question.
function show(title, text) {
  console.log('\n' + frame(title, text, { columns: process.stdout.columns || 80, color: Boolean(process.stdout.isTTY) }));
}

function registeredAccount(root, member) {
  try {
    return zoneIdentity(zonePath(root, memberRelative(member)))?.account?.toLowerCase();
  } catch {
    return undefined;
  }
}

// Open a workspace in VS Code: the code command, or on macOS the installed app.
function openWorkspace(file) {
  const windows = process.platform === 'win32';
  const probe = spawnSync('code', ['--version'], { encoding: 'utf8', timeout: 5000, shell: windows });
  if (probe.status === 0) {
    const child = windows
      ? spawn('cmd.exe', ['/d', '/s', '/c', 'code "' + file + '"'], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true })
      : spawn('code', [file], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
    return true;
  }
  return process.platform === 'darwin' && spawnSync('open', ['-b', 'com.microsoft.VSCode', file]).status === 0;
}

function copyText(text) {
  const tool = { darwin: ['pbcopy', []], win32: ['clip', []] }[process.platform];
  return Boolean(tool) && spawnSync(tool[0], tool[1], { input: text }).status === 0;
}

const realTerminal = () => Boolean(process.stdin.isTTY && process.stdout.isTTY && typeof process.stdin.setRawMode === 'function');

// The line reader and the key reader cannot share the terminal: close it, and ask() opens a new one.
function releaseLines() {
  prompt?.close();
  prompt = undefined;
  lines = undefined;
}

// A recommended item is labeled and starts selected.
const labeled = items => items.map(item => item.recommended ? { ...item, label: item.label + ' (recommended)' } : item);

async function choose(question, items, help) {
  hint(help);
  const initial = Math.max(0, items.findIndex(item => item.recommended));
  // A real terminal gets an arrow-key list. Piped input and scripts pick by number.
  if (realTerminal()) {
    releaseLines();
    return select(question, labeled(items), { initial });
  }
  console.log(question);
  labeled(items).forEach((item, index) => console.log('  ' + (index + 1) + ') ' + item.label));
  return askValid('Number:', {
    fallback: items.some(item => item.recommended) ? String(initial + 1) : undefined, flag: 'a choice',
    parse: answer => {
      const item = items[Number(answer) - 1];
      if (!/^\d+$/.test(answer.trim()) || !item) throw new Error('Enter a number from 1 to ' + items.length);
      return item.value;
    },
  });
}

// Several answers: a checklist in a real terminal, comma-separated numbers otherwise.
async function pickMany(question, items, { checked = [], help } = {}) {
  hint(help);
  if (realTerminal()) {
    releaseLines();
    return multiSelect(question, labeled(items), { checked });
  }
  console.log(question);
  labeled(items).forEach((item, index) => console.log('  ' + (index + 1) + ') ' + item.label));
  const fallback = items.map((item, index) => checked.includes(item.value) ? String(index + 1) : '').filter(Boolean).join(',') || '0';
  return askValid('Numbers separated by commas, or 0 for none:', {
    fallback, flag: 'a choice',
    parse: answer => {
      if (answer.trim() === '0') return [];
      const numbers = splitList(answer);
      if (!numbers.length || numbers.some(number => !/^\d+$/.test(number) || !items[Number(number) - 1])) {
        throw new Error('Enter numbers from 1 to ' + items.length + ', separated by commas');
      }
      return [...new Set(numbers.map(number => items[Number(number) - 1].value))];
    },
  });
}

const expandHome = text => text.replace(/^~(?=$|[\\/])/, os.homedir());
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function parseEmail(text) {
  if (!emailPattern.test(text.trim())) throw new Error('Enter a work email, such as anna@company.com');
  return text.trim();
}

function gitEmail() {
  const result = spawnSync('git', ['config', '--global', 'user.email'], { encoding: 'utf8' });
  return result.status === 0 && result.stdout.trim() || undefined;
}

const activeMembers = manifest => manifest.members.filter(item => item.state !== 'archived');

async function askMember(manifest, { emailDefault, roles: suggested } = {}) {
  const display_name = await askValid('Full name:', {
    given: options['display-name'], flag: '--display-name', parse: text => plainText(text, 'Name'),
    help: 'fullName',
  });
  const email = await askValid('Work email:', {
    given: options.email, fallback: emailDefault, flag: '--email', parse: parseEmail,
    help: 'email',
  });
  const roles = !interactive && !options.role && suggested ? suggested : await askRoles(suggested);
  const handle = await askValid('Short name for the personal folder:', {
    given: options.handle, fallback: suggestHandle(display_name, manifest), flag: '--handle',
    parse: text => availableHandle(text.trim(), manifest),
    help: 'handle',
  });
  return memberEntry({ handle, display_name, email, roles });
}

// Roles come from a fixed list, so each one brings its skills. "Other" takes any text and gets the core skills only.
async function askRoles(current = []) {
  const parseText = text => {
    const list = splitList(text).map(item => plainText(item, 'Role'));
    if (!list.length) throw new Error('Enter at least one role');
    return list;
  };
  if (options.role) return parseText(options.role.join(','));
  const roles = roleCatalog().roles;
  if (!realTerminal()) {
    // Piped input and scripts answer with numbers from the list or with role names.
    hint('role');
    console.log('Roles:');
    roles.forEach((role, index) => console.log('  ' + (index + 1) + ') ' + role.label));
    return askValid('Role numbers or names, separated by commas:', {
      given: undefined, fallback: current.join(', ') || undefined, flag: '--role',
      parse: text => parseText(splitList(text).map(item => /^\d+$/.test(item) && roles[Number(item) - 1] ? roles[Number(item) - 1].label : item).join(',')),
    });
  }
  for (;;) {
    const picked = await pickMany('Roles (Space to mark, Enter to confirm):', [
      ...roles.map(role => ({ label: role.label, value: role.label })),
      { label: 'Other… (type the role; gets the core skills only)', value: null },
    ], { checked: current.filter(text => matchRole(text)).map(text => matchRole(text).label), help: 'role' });
    const named = picked.filter(Boolean);
    if (picked.includes(null)) {
      const others = current.filter(text => !matchRole(text));
      named.push(...parseText(await ask('Other roles, separated by commas:', others.join(', ') || undefined)));
    }
    if (named.length) return [...new Set(named)];
    console.log('Pick at least one role.');
  }
}

function describeSkills(member) {
  const set = skillSet(member);
  return (set.roles.length ? set.roles.join(', ') + ': ' + set.role.length + ' role skill(s)' : 'no listed role: core skills only') +
    ' + ' + set.core.length + ' core';
}

function guessTenant(url) {
  const match = new URL(url).hostname.match(/^([a-z0-9-]+?)(?:-my)?\.sharepoint\.com$/i);
  return match ? match[1].toLowerCase() + '.onmicrosoft.com' : undefined;
}

async function askList(question, flag, fallback = '', help) {
  return askValid(question, { given: options[flag]?.join(','), fallback, flag: '--' + flag, parse: splitList, help });
}

// The questions for a first setup: storage, glossary and approved assistants.
async function teamSettings(parent) {
  const synced = /onedrive|sharepoint/i.test(parent);
  const provider = options.provider ?? (interactive ? await choose('Where will the team keep its context?', [
    { label: 'A SharePoint library synced by OneDrive' + (synced ? ', this folder looks synced' : ''), value: 'sharepoint', recommended: true },
    { label: 'Only this computer, for a local test', value: 'local' },
  ], 'storage') : undefined);
  if (!['local', 'sharepoint'].includes(provider)) throw new Error('Provide --provider local or sharepoint, or a team --config');
  const storage = { provider };
  if (provider === 'sharepoint') {
    storage.library_url = await askValid('SharePoint library address:', {
      given: options['library-url'], flag: '--library-url', help: 'library',
      parse: text => {
        let url;
        try { url = new URL(text.trim()); } catch { throw new Error('Paste the full https:// address of the library'); }
        if (url.protocol !== 'https:') throw new Error('Use the https:// address of the library');
        return url.href;
      },
    });
    storage.tenant = await askValid('Microsoft 365 tenant:', {
      given: options.tenant, fallback: guessTenant(storage.library_url), flag: '--tenant', parse: text => plainText(text, 'Tenant'), help: 'tenant',
    });
  }
  const feature = await askList('Features, separated by commas:', 'feature', '', 'feature');
  const release = await askList('Releases, separated by commas:', 'release', '', 'release');
  const work_items = options['work-item'] ?? [];
  const work_item_formats = options['work-item-format'] ?? (interactive && !options['work-item'] ? await askWorkItemFormats() : []);
  return {
    storage,
    glossary: { feature, release, work_items, ...(work_item_formats.length ? { work_item_formats } : {}) },
    allowed_ai_clients: options['ai-client'] ?? (interactive ? await askAssistants() : []),
  };
}

async function askWorkItemFormats() {
  const choice = await choose('Which tracker holds your tasks?', [
    ...Object.entries(workItemFormats).map(([value, format]) => ({ label: format.label + ' (' + format.example + ')', value, recommended: value === 'azure-devops' })),
    { label: 'We do not link notes to tasks', value: null },
  ], 'tracker');
  return choice ? [choice] : [];
}

const assistants = ['GitHub Copilot', 'Microsoft 365 Copilot', 'ChatGPT Enterprise', 'Claude', 'Gemini', 'Cursor'];

async function askAssistants(current = []) {
  const choices = await pickMany('Which AI assistants may the team use with project data?', [
    ...assistants.filter(name => !current.includes(name)).map(name => ({ label: name, value: name, recommended: name === 'GitHub Copilot' })),
    { label: 'Other…', value: null },
  ], { checked: current.length ? [] : ['GitHub Copilot'], help: 'assistants' });
  const named = choices.filter(Boolean);
  if (choices.includes(null)) named.push(...splitList(await ask('Other assistant names, separated by commas:')));
  return named;
}

async function newTeam(parent) {
  const config = await teamSettings(parent);
  if (options['display-name'] === undefined) hint('self');
  if (options['display-name'] === undefined && !await confirm('Are you a member of this team too?', true)) return { config };
  const self = await askMember({ members: [] }, { emailDefault: gitEmail() });
  if (!options.wiki) hint('wiki');
  if (options.wiki || await confirm('Create a domain wiki too?')) config.knowledge = await askWiki([self.handle]);
  return { config, roster: [self] };
}

async function askWiki(curators) {
  const language = await askValid('Wiki language:', {
    given: options.language, fallback: 'English', flag: '--language', parse: text => plainText(text, 'Language'), help: 'wikiLanguage',
  });
  return { curators, language, rules: options.rules === undefined ? '' : plainText(options.rules, 'Rules') };
}

function printWikiAccess(root, manifest) {
  const accounts = Object.fromEntries(manifest.members.map(member => [member.handle, registeredAccount(root, member)]));
  const steps = accessSteps(manifest, accounts);
  if (steps.length) console.log('In SharePoint:');
  for (const step of steps) console.log('  - ' + step);
}

function describeStorage(manifest) {
  return manifest.storage.provider === 'sharepoint'
    ? 'SharePoint ' + manifest.storage.library_url + ' (tenant ' + manifest.storage.tenant + ')'
    : 'this computer only (local test)';
}

function describeGlossary(manifest) {
  const { feature, release, work_items } = manifest.glossary;
  const formats = (manifest.glossary.work_item_formats ?? []).map(name => workItemFormats[name].label + ' (' + workItemFormats[name].example + ')');
  const parts = [['features', feature], ['releases', release], ['work items', [...formats, ...work_items]]]
    .filter(([, list]) => list.length).map(([label, list]) => label + ' ' + list.join(', '));
  return parts.join('; ') || 'empty (add keys with ctx team)';
}

function zoneInLibrary(manifest, handle) {
  return (manifest.storage.library_root ? '' : manifest.folder_slug + '/') + 'members/' + handle;
}

async function init() {
  const name = await askValid('Team or project name:', {
    given: options.name, flag: '--name', parse: text => plainText(text, 'Name'),
    help: 'name',
  });
  const parent = path.resolve(expandHome(await askValid('Where should the team folder go?', {
    given: options.parent, fallback: process.cwd(), flag: '--parent', parse: text => required(text.trim(), 'a folder'),
    help: 'parent',
  })));
  const config = options.config ? readInput(options.config) : undefined;
  if (config && !object(config)) throw new Error('Team configuration must be a mapping');
  const roster = options.roster ? rosterFrom(readInput(options.roster)) : config?.members && rosterFrom(config);
  // Without a config, try the existing team first: a repeated init only fills missing files and needs no answers.
  let settings = config ? { config, roster } : undefined;
  let self;
  let slug = options['folder-slug'];
  let plan;
  for (;;) {
    try {
      plan = planInit({ name, parent, slug, libraryRoot: options['library-root'], config: settings?.config, roster: settings?.roster });
      break;
    } catch (error) {
      if (!settings && /storage settings/.test(error.message)) {
        settings = await newTeam(parent);
        // The person running init gave their own details: offer to connect them right after.
        self = settings.roster?.[0]?.handle;
        continue;
      }
      if (!interactive || !/slug|occupied|already owns/.test(error.message)) throw error;
      console.error(error.message);
      slug = required(await ask('Choose a different ASCII folder slug, or press Enter to stop.'), 'a folder slug');
    }
  }
  const { manifest } = plan;
  if (options.wiki && !wikiSettings(manifest)) throw new Error('The wiki needs a curator. Add yourself as a member, or run ctx wiki init later.');
  const created = plan.bytes === undefined;
  if (options.json) {
    print({
      context_name: manifest.context_name, folder_slug: manifest.folder_slug, root: plan.root,
      team_id: manifest.team_id, provider: manifest.storage.provider,
      decision_authorities: manifest.decision_authorities, zones: publicPaths(plan.groups),
      access_checklist: accessChecklist(),
    });
  } else {
    console.log('\nTeam:      ' + manifest.context_name);
    console.log('Folder:    ' + plan.root + (created ? ' (new)' : ' (existing: only missing files are added)'));
    console.log('Storage:   ' + describeStorage(manifest));
    console.log('Members:   ' + (plan.groups.map(({ member, account }) => member.display_name + ' (' + member.handle +
      (account ? ', ' + account : '') + ')').join(', ') || 'none yet. Add them with ctx onboard'));
    console.log('Glossary:  ' + describeGlossary(manifest));
    console.log('AI:        ' + (manifest.allowed_ai_clients.join(', ') || 'pending IT approval'));
    describeWiki(manifest);
  }
  hint('create');
  if (!await approved(created ? 'Create the team folder?' : 'Add the missing files?', true)) return;
  applyInit(plan);
  console.log('\nBootstrap complete: ' + plan.root);
  const own = self && plan.groups.find(group => group.member.handle === self);
  if (own && !options.join) hint('connect');
  const connect = Boolean(own) && (options.join || await confirm('Connect yourself on this computer now?', true));
  console.log('\nNext steps:');
  let step = 1;
  if (manifest.storage.provider === 'sharepoint') {
    console.log(step++ + '. Set the SharePoint permissions:');
    for (const line of accessChecklist()) console.log('   - ' + line);
    if (wikiSettings(manifest)) for (const line of accessSteps(manifest, Object.fromEntries(plan.groups.map(group => [group.member.handle, group.account])))) console.log('   - ' + line);
  }
  console.log(step++ + '. Add teammates: cd "' + plan.root + '" && ctx onboard');
  for (const { member, zone } of plan.groups.filter(group => group.account && !(connect && group === own))) {
    console.log(step++ + '. Connect ' + member.display_name + ': cd "' + zone + '" && ctx join');
  }
  console.log(step + '. Add decision owners and glossary keys at any time: ctx team');
  if (!connect) return;
  options.root = plan.root;
  options.handle = own.member.handle;
  await join();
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

// Outside a team folder, look for teams in the folders OneDrive syncs, so nobody has to find and type a path.
async function locateTeam(error) {
  const teams = findTeams();
  if (!interactive) {
    if (!teams.length) throw error;
    throw new Error(error.message + ' Teams on this computer: ' + teams.map(item => item.name + ' (' + item.root + ')').join(', '));
  }
  if (teams.length === 1) {
    show('Team found', ['Found "' + teams[0].name + '" in the folders OneDrive syncs:', teams[0].root]);
    if (await confirm('Is this your team?', true)) return teams[0].root;
  } else if (teams.length > 1) {
    const choice = await choose('Which team do you want to join?', [
      ...teams.map(item => ({ label: item.name + ' (' + item.root + ')', value: item.root })),
      { label: 'Another folder…', value: null },
    ], 'teams');
    if (choice) return choice;
  }
  return askValid('Path to the team folder:', {
    flag: '--root', help: 'teamPath', parse: text => teamRoot(path.resolve(expandHome(required(text.trim(), 'a folder')))),
  });
}

async function join() {
  if (!options.root) {
    try {
      teamRoot(process.cwd());
    } catch (error) {
      options.root = await locateTeam(error);
    }
  }
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  if (options.request) return requestAccess(root);
  if (!options.handle) {
    try {
      options.handle = ownZone(process.cwd()).member.handle;
    } catch {
      if (!interactive) throw new Error('Run ctx join from your personal folder, provide --handle, or ask to join with --request');
      const team = manifestAt(root);
      console.log('Team: ' + team.context_name);
      // Suggest the member whose registered account matches this computer's Git email.
      const email = gitEmail()?.toLowerCase();
      const handle = await choose('Who are you?', [
        ...activeMembers(team).map(member => ({
          label: member.display_name + ', ' + member.roles.join(', ') + ' (' + member.handle + ')', value: member.handle,
          recommended: Boolean(email) && registeredAccount(root, member) === email,
        })),
        { label: 'I am not on the list: ask the administrator to add me', value: null },
      ], 'who');
      if (handle === null) return requestAccess(root);
      options.handle = handle;
    }
  }
  options.root = root;
  const context = contextFromOptions();
  const { manifest, member } = context;
  const roster = options.roster ? rosterFrom(readInput(options.roster)) : undefined;
  const entry = joinAccount(context, { roster, email: options.email }) ??
    joinAccount(context, { email: await askValid('Your work email:', { flag: '--email', parse: parseEmail, help: 'email' }) });
  if (manifest.storage.provider === 'sharepoint' && (options.account === undefined || options.tenant === undefined) && interactive) {
    show('Check OneDrive', [
      'Signed in as: ' + entry.email, 'Organization: ' + manifest.storage.tenant,
      'Your folder ' + zoneInLibrary(manifest, member.handle) + ' is set to "Always keep on this device" and shows Up to date.',
    ]);
    if (!await confirm('Is OneDrive set up like this?', true)) {
      console.log('Fix OneDrive first, then run ctx join again.');
      return;
    }
    options.account ??= entry.email;
    options.tenant ??= manifest.storage.tenant;
  }
  const selection = { ...options, single: options['single-root'], allowed: options.peer };
  if (selection.allowed) for (const handle of selection.allowed) memberAt(manifest, handle);
  const inspected = inspectJoin(context, entry, selection);
  const locations = devicePaths(context.root, manifest, member.handle, options.state);
  if (options.json) {
    print({ zone: context.zone, account: entry.email, tenant: manifest.storage.tenant,
      ...inspected, workspace: locations.workspace, map: locations.map });
  } else {
    console.log('\n' + member.display_name + ' in ' + manifest.context_name);
    console.log('  Your folder:  ' + context.zone);
    console.log('  Git identity: ' + entry.display_name + ' <' + entry.email + '>');
    console.log('  Workspace:    ' + locations.workspace);
  }
  hint('setup');
  if (!await approved('Set up Git and your VS Code workspace?', true)) return;
  const joined = applyJoin(context, entry, selection);
  if (options.json) print(joined);
  if (joined.changes.length) {
    if (!options['initial-commit']) hint('commit');
    if (options['initial-commit'] || await confirm('Save the starter files as your first commit?', true)) {
      const snapshot = review(context.zone);
      const committed = applyReview(context.zone, {
        id: snapshot.id, action: 'commit', message: 'Bootstrap personal context', paths: snapshot.files.map(file => file.path),
      });
      if (options.json) print(committed);
      else console.log('Saved the first commit.');
    } else {
      console.log('Review the starter files in Source Control and save the first commit before using stash.');
    }
  }
  const startPrompt = 'Resume my context for ' + member.handle +
    '. Read my AGENTS.md and handoff, review pending topics and check for relevant peer updates.';
  // The member approved the workspace, so open it. Scripts open it only with --open.
  const opened = (realTerminal() || options.open) && openWorkspace(joined.workspace);
  const copied = realTerminal() && copyText(startPrompt);
  show('Next step', [
    opened ? 'VS Code is opening your workspace.' : 'Open your workspace in VS Code with: code "' + joined.workspace + '"',
    'In Copilot Chat start a new chat and send the prompt below' + (copied ? '. It is already copied: paste it.' : '.'),
  ]);
  console.log(startPrompt);
  if (manifest.storage.provider === 'sharepoint') console.log('Run the two-account workspace and permission smoke tests documented in docs/pilot.md.');
}

async function requestAccess(root) {
  const manifest = manifestAt(root);
  console.log('Team: ' + manifest.context_name);
  hint('ask');
  const plan = planRequest(root, manifest, await askMember(manifest, { emailDefault: gitEmail() }));
  const { request } = plan;
  if (options.json) print(request);
  else console.log('\n' + request.display_name + ', ' + request.roles.join(', ') + ' <' + request.email + '>, folder name ' + request.handle);
  if (!await approved('Send this request?', true)) return;
  try {
    applyRequest(plan);
  } catch (error) {
    if (!['EACCES', 'EPERM', 'EROFS'].includes(error.code)) throw error;
    throw new Error('You cannot write to ' + path.dirname(plan.file) + '. Ask the administrator to add you with ctx onboard.');
  }
  console.log('Request saved' + (manifest.storage.provider === 'sharepoint' ? '. Wait until OneDrive shows it as synced' : '') +
    '. Once the administrator approves it, run ctx join again and pick your name.');
}

function invitation(manifest, plan) {
  const { member, account, zone } = plan;
  console.log('\nAdded ' + member.display_name + '.');
  const steps = [];
  if (manifest.storage.provider === 'sharepoint') {
    console.log('In SharePoint, open ' + zoneInLibrary(manifest, member.handle) + ' > Manage access: stop inheriting permissions, keep the project group Read and give ' + account + ' Contribute.');
    steps.push('In OneDrive, sync the team library and set the folder ' + zoneInLibrary(manifest, member.handle) + ' to "Always keep on this device".');
    steps.push('Open a terminal in that folder and run: ctx join');
  } else {
    steps.push('Open a terminal and run: cd "' + zone + '" && ctx join');
  }
  console.log('Send this to ' + member.display_name.split(/\s+/)[0] + ':');
  console.log('  You are on the "' + manifest.context_name + '" team context.');
  steps.forEach((step, index) => console.log('  ' + (index + 1) + '. ' + step));
}

async function addMember(root, entry, request) {
  const manifest = manifestAt(root);
  const plan = planMember(root, manifest, entry);
  if (options.json) {
    print({ zones: publicPaths([plan]), access_checklist: accessChecklist() });
  } else {
    console.log('\n' + entry.display_name + ', ' + entry.roles.join(', '));
    console.log('  Skills:  ' + describeSkills(entry));
    console.log('  Account: ' + entry.email);
    console.log('  Folder:  ' + plan.zone + (plan.existing ? ' (already on the team: only missing files are added)' : ''));
    if (request && manifest.storage.provider === 'sharepoint') {
      console.log('  Before approving, check in SharePoint that requests/' + request.name + ' was created by ' + entry.email + '.');
    }
  }
  if (!await approved((request ? 'Approve ' : 'Add ') + entry.display_name + '?', true)) return false;
  applyMember(root, manifest, plan);
  if (request) removeRequest(root, request);
  invitation(manifest, plan);
  return true;
}

function findRequest(root, handle) {
  const request = pendingRequests(root, manifestAt(root)).find(item => item.name === handle + '.json');
  if (!request) throw new Error('No access request from ' + handle);
  if (request.problem) throw new Error(request.name + ': ' + request.problem);
  return request;
}

function listRequests(pending) {
  if (!pending.length) return;
  console.log('Access requests:');
  for (const item of pending) {
    console.log('  ' + (item.problem ? item.name + ': ' + item.problem
      : item.entry.handle + ': ' + item.entry.display_name + ', ' + item.entry.roles.join(', ') + ' <' + item.entry.email + '>'));
  }
}

async function onboard() {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  if (options.member) {
    const raw = readInput(options.member);
    const entry = rosterFrom(Array.isArray(raw) || Array.isArray(raw?.members) ? raw : [raw]);
    if (entry.length !== 1) throw new Error('Supply exactly one new member');
    await addMember(root, entry[0]);
    return;
  }
  for (const handle of options.decline ?? []) {
    const request = pendingRequests(root, manifestAt(root)).find(item => item.name === handle + '.json');
    if (!request) throw new Error('No access request from ' + handle);
    if (await approved('Decline and remove the request from ' + handle + '?')) removeRequest(root, request);
  }
  for (const handle of options.approve ?? []) {
    const request = findRequest(root, handle);
    await addMember(root, request.entry, request);
  }
  if (options['display-name'] !== undefined || options.email !== undefined) {
    await addMember(root, await askMember(manifestAt(root)));
    return;
  }
  if (options.approve || options.decline) return;
  const manifest = manifestAt(root);
  const pending = pendingRequests(root, manifest);
  if (!interactive) {
    console.log('Team: ' + manifest.context_name + ', ' + activeMembers(manifest).length + ' member(s)');
    listRequests(pending);
    console.log('Add a teammate with --display-name, --email and --role, or answer a request with --approve or --decline HANDLE.');
    return;
  }
  console.log('Team: ' + manifest.context_name + '. Members: ' + (activeMembers(manifest).map(item => item.display_name).join(', ') || 'none yet'));
  for (const request of pending) {
    if (request.problem) {
      console.log('\nThe request ' + request.name + ' cannot be approved: ' + request.problem);
      if (await confirm('Remove it?')) removeRequest(root, request);
      continue;
    }
    const { entry } = request;
    console.log('\n' + entry.display_name + ' <' + entry.email + '> asks to join as ' + entry.roles.join(', ') + '.');
    const choice = await choose('What do you want to do?', [
      { label: 'Approve', value: 'approve' }, { label: 'Decline and remove the request', value: 'decline' }, { label: 'Decide later', value: 'later' },
    ], 'request');
    if (choice === 'approve') await addMember(root, entry, request);
    if (choice === 'decline') removeRequest(root, request);
  }
  let first = true;
  hint('teammate');
  while (await confirm(first ? 'Add a teammate?' : '\nAdd another teammate?', first)) {
    first = false;
    await addMember(root, await askMember(manifestAt(root)));
  }
}

async function askAuthority(manifest) {
  const members = activeMembers(manifest);
  if (!members.length) throw new Error('Add members with ctx onboard before naming decision owners');
  const scope = await askValid('Decision topic:', { flag: '--scope', parse: text => plainText(text, 'Decision scope'), help: 'scope' });
  const responsible = await choose('Who decides it?', members.map(item => ({ label: item.display_name + ' (' + item.handle + ')', value: item.handle })));
  const delegation = await askValid('What can they approve?', { flag: '--delegation', parse: text => plainText(text, 'What they approve'), help: 'delegation' });
  const canonical_source = await askValid('Where is the decision recorded?', {
    flag: '--canonical-source', parse: text => plainText(text, 'Where the decision is recorded'), help: 'source',
  });
  return { scope, responsible, delegation, canonical_source };
}

function describeWiki(manifest) {
  const wiki = wikiSettings(manifest);
  if (wiki) console.log('Wiki:      ' + wiki.language + '; curators ' + wiki.curators.join(', '));
}

function describeTeam(manifest) {
  console.log('Team:      ' + manifest.context_name);
  console.log('Storage:   ' + describeStorage(manifest));
  console.log('Members:   ' + (activeMembers(manifest).map(item => item.display_name + ' (' + item.handle + ')').join(', ') || 'none yet'));
  console.log('Glossary:  ' + describeGlossary(manifest));
  console.log('AI:        ' + (manifest.allowed_ai_clients.join(', ') || 'pending IT approval'));
  console.log('Decisions: ' + (manifest.decision_authorities.map(item => item.scope + ' by ' + item.responsible).join(', ') || 'none yet'));
  describeWiki(manifest);
}

async function team() {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  const changes = {
    feature: [...options.feature ?? []], release: [...options.release ?? []], work_items: [...options['work-item'] ?? []],
    work_item_formats: [...options['work-item-format'] ?? []], ai_clients: [...options['ai-client'] ?? []], authorities: [],
    add_curators: [...options['add-curator'] ?? []], remove_curators: [...options['remove-curator'] ?? []],
  };
  if (options.handle !== undefined || options.role !== undefined) {
    if (options.handle === undefined || options.role === undefined) throw new Error('Change roles with --handle HANDLE and --role ROLE...');
    await changeRoles(root, manifest, memberAt(manifest, options.handle));
    return;
  }
  if (options.scope !== undefined) {
    changes.authorities.push({
      scope: options.scope, responsible: required(options.responsible, '--responsible'),
      delegation: required(options.delegation, '--delegation'), canonical_source: required(options['canonical-source'], '--canonical-source'),
    });
  }
  let rolesSaved = false;
  if (!Object.values(changes).some(list => list.length)) {
    describeTeam(manifest);
    if (!interactive) {
      console.log('Change settings with --feature, --release, --work-item-format, --ai-client, --add-curator, --remove-curator, or --scope with --responsible, --delegation and --canonical-source.');
      return;
    }
    for (;;) {
      const choice = await choose('\nWhat do you want to change?', [
        { label: 'Add features or releases', value: 'glossary' },
        { label: 'Link notes to a task tracker', value: 'tracker' },
        { label: 'Set who decides a topic', value: 'authority' },
        { label: 'Add approved AI assistants', value: 'ai' },
        { label: 'Change a member\'s roles and skills', value: 'roles' },
        ...(wikiSettings(manifest) ? [{ label: 'Choose the wiki curators', value: 'curators' }] : []),
        { label: 'Done', value: 'done' },
      ], 'settings');
      if (choice === 'done') break;
      if (choice === 'roles') {
        const members = activeMembers(manifestAt(root));
        if (!members.length) { console.log('No members yet. Add them with ctx onboard.'); continue; }
        const handle = await choose('Whose roles?', members.map(item => ({ label: item.display_name + ', ' + item.roles.join(', ') + ' (' + item.handle + ')', value: item.handle })));
        const current = manifestAt(root);
        rolesSaved = await changeRoles(root, current, memberAt(current, handle)) || rolesSaved;
        continue;
      }
      if (choice === 'glossary') {
        hint('feature');
        changes.feature.push(...splitList(await ask('Features, separated by commas:')));
        hint('release');
        changes.release.push(...splitList(await ask('Releases, separated by commas:')));
      }
      if (choice === 'tracker') changes.work_item_formats.push(...await askWorkItemFormats());
      if (choice === 'authority') changes.authorities.push(await askAuthority(manifest));
      if (choice === 'curators') {
        const current = wikiSettings(manifest).curators;
        const picked = await askCurators(manifest, current);
        changes.add_curators = picked.filter(handle => !current.includes(handle));
        changes.remove_curators = current.filter(handle => !picked.includes(handle));
      }
      if (choice === 'ai') changes.ai_clients.push(...await askAssistants(manifest.allowed_ai_clients));
    }
  }
  // A role change in the menu is saved at once, so the other settings are planned on top of the saved manifest.
  const plan = planTeamSettings(rolesSaved ? manifestAt(root) : manifest, changes);
  if (!plan.changed) {
    console.log(rolesSaved ? 'No other settings to save.' : 'Nothing to change.');
    return;
  }
  console.log('\nChanges:');
  for (const line of plan.summary) console.log('  - ' + line);
  if (await approved('Save these team settings?', true)) {
    applyTeamSettings(root, plan);
    console.log('Saved. Members see the change after sync.');
    if (changes.add_curators.length || changes.remove_curators.length) {
      console.log('A new curator\'s assistant gets the wiki skills at the start of the next session (ctx status, then ctx upgrade).');
      if (changes.remove_curators.length && plan.next.storage.provider === 'sharepoint') console.log('Remove the Contribute grant on ' + wikiDir + '/ from: ' + changes.remove_curators.join(', ') + '.');
      printWikiAccess(root, plan.next);
    }
  }
}

// The manifest holds each member's roles. The member's agent sees the new skills at its next ctx status
// and applies them with ctx upgrade, as with a kit upgrade.
async function changeRoles(root, manifest, member) {
  if (member.state === 'archived') throw new Error('The member is archived');
  const roles = await askRoles(member.roles);
  // The same roles in another spelling or order, such as "team lead" and "Team Lead", are not a change.
  const names = list => [...new Set(list.map(text => matchRole(text)?.label ?? text))].sort().join('\n');
  if (names(roles) === names(member.roles)) {
    console.log('The roles stay the same: ' + member.roles.join(', ') + '.');
    return false;
  }
  const before = skillSet(member);
  const after = skillSet({ ...member, roles });
  console.log('\n' + member.display_name + ': ' + member.roles.join(', ') + ' -> ' + roles.join(', '));
  const added = after.role.filter(name => !before.role.includes(name));
  const removed = before.role.filter(name => !after.role.includes(name));
  if (added.length) console.log('  Skills added:   ' + added.join(', '));
  if (removed.length) console.log('  Skills removed: ' + removed.join(', '));
  if (!added.length && !removed.length) console.log('  The skills stay the same.');
  if (!await approved('Save the new roles?', true)) return false;
  assertManifestUnchanged(root, manifest);
  const next = { ...manifest, members: manifest.members.map(item => item.handle === member.handle ? { ...item, roles } : item) };
  atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(next));
  console.log('Saved.' + (added.length || removed.length
    ? ' ' + member.display_name.split(/\s+/)[0] + '\'s assistant applies the skills at the start of the next session (ctx status, then ctx upgrade).' : ''));
  return true;
}

// Link the person who leaves or is away with the one who takes over. Both keep their own folder until ctx offboard.
async function transition() {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  let manifest = manifestAt(root);
  if (options.temporary && options.permanent) throw new Error('Choose --temporary or --permanent');
  const label = member => member.display_name + ', ' + member.roles.join(', ') + ' (' + member.handle + ')';
  const name = handle => memberAt(manifest, handle).display_name;
  const left = manifest.members.filter(item => item.state === 'archived' && !takenOver(root, manifest, item));
  const from = options.from ?? (interactive ? await choose('Whose work is handed over?', [
    ...activeMembers(manifest).map(member => ({ label: label(member) + (member.transition ? ', in transition to ' + name(member.transition.to) : ''), value: member.handle })),
    ...left.map(member => ({ label: label(member) + ', left the team', value: member.handle, recommended: awaitsTakeover(root, manifest, member) && !member.successor })),
  ], 'transitionFrom') : required(undefined, '--from HANDLE'));
  const member = memberAt(manifest, from);
  let end = options.end;
  if (!end && interactive && options.to === undefined && options['display-name'] === undefined) {
    if (member.transition) {
      const temporary = member.transition.kind === 'temporary';
      end = await choose(member.display_name + ' is in a ' + member.transition.kind + ' transition to ' + name(member.transition.to) + '. What now?', [
        { label: temporary ? 'End it: ' + member.display_name + ' is back' : 'Cancel it: ' + member.display_name + ' stays', value: true },
        { label: 'Change the person or the kind', value: false },
      ]);
    } else if (awaitsTakeover(root, manifest, member)) {
      end = await choose('What happens with the work of ' + member.display_name + '?', [
        { label: 'Somebody takes it over', value: false, recommended: true }, { label: 'Nobody continues it: keep it as history', value: true },
      ]);
    }
  }
  if (end) {
    const plan = planEndTransition(root, manifest, { from });
    console.log(plan.closed ? 'The work of ' + member.display_name + ' is finished. The records stay in archive/' + from + ' as history.'
      : 'End the ' + plan.kind + ' transition from ' + member.display_name + ' to ' + plan.successor.display_name + '. Both stay on the team.');
    if (plan.delegated?.length) console.log('  ' + plan.successor.display_name + ' no longer decides: ' + plan.delegated.join(', '));
    if (!await approved('Save?', true)) return;
    saveManifest(root, manifest, plan.next);
    console.log('Saved.' + (plan.kind === 'temporary' ? ' The assistant of ' + member.display_name + ' shows what changed in the meantime.' : ''));
    return;
  }
  // A new person is created here too, so a replacement needs no separate ctx onboard.
  let to = options.to;
  let added;
  if (to === undefined && options['display-name'] === undefined) {
    if (!interactive) throw new Error('Provide --to HANDLE, or --display-name and --email for a new person');
    to = await choose('Who takes over?', [
      { label: 'A new person', value: null, recommended: true },
      ...activeMembers(manifest).filter(item => item.handle !== from).map(item => ({ label: label(item), value: item.handle })),
    ], 'transitionTo') ?? undefined;
  }
  if (to === undefined) {
    const entry = await askMember(manifest, { roles: member.roles });
    added = planMember(root, manifest, entry);
    to = entry.handle;
  }
  const kind = options.temporary ? 'temporary' : options.permanent || member.state === 'archived' || !interactive ? 'permanent' : await choose('For good or for a while?', [
    { label: 'For good: ' + member.display_name + ' leaves the team or the role', value: 'permanent', recommended: true },
    { label: 'For a while: ' + member.display_name + ' comes back, for example from leave', value: 'temporary' },
  ], 'transitionKind');
  const scopes = scopesOf(manifest, from);
  const decide = options.decide || (kind === 'temporary' && scopes.length > 0 &&
    await confirm('May the person taking over also decide ' + scopes.join(', ') + ' in the meantime?'));
  const preview = added ? { ...manifest, members: [...manifest.members, added.member] } : manifest;
  const plan = planTransition(root, preview, { from, to, kind, decide });
  console.log('\n' + member.display_name + ' -> ' + plan.successor.display_name + (plan.archived ? '' : ', ' + kind));
  if (added) {
    console.log('  New member: ' + plan.successor.roles.join(', ') + ', ' + added.account);
    console.log('  Folder:     ' + added.zone);
  }
  if (plan.archived) {
    console.log('  Records:    the assistant of ' + plan.successor.display_name + ' offers to copy them at the next session');
    if (scopes.length) console.log('  Decisions:  ' + scopes.join(', ') + ' pass to ' + plan.successor.display_name);
  } else {
    console.log('  Until then: both work in their own folders, and their assistants know about the handover');
    if (scopes.length) console.log('  Decisions:  ' + scopes.join(', ') + ' stay with ' + member.display_name + (plan.delegated.length ? '; ' + plan.successor.display_name + ' may decide them too' : ''));
    console.log('  To finish:  ' + (kind === 'temporary' ? 'ctx transition --from ' + from + ' --end when ' + member.display_name + ' is back' : 'ctx offboard --handle ' + from + ' on the last day'));
  }
  if (!await approved('Start the handover?', true)) return;
  if (added) {
    applyMember(root, manifest, added);
    manifest = manifestAt(root);
  }
  saveManifest(root, manifest, planTransition(root, manifest, { from, to, kind, decide }).next);
  if (added) invitation(manifest, added);
  console.log('Saved. Assistants see it after sync.');
}

function saveManifest(root, before, next) {
  assertManifestUnchanged(root, before);
  validateManifest(next);
  atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(next));
}

async function offboard() {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  if (options.finished && options.successor !== undefined) throw new Error('Choose --successor or --finished');
  const handle = options.handle ?? (interactive ? await choose('Who leaves the team?', activeMembers(manifest).map(item => ({
    label: item.display_name + ' (' + item.handle + ')' + (item.transition ? ', in transition to ' + memberAt(manifest, item.transition.to).display_name : ''),
    value: item.handle, recommended: item.transition?.kind === 'permanent',
  }))) : required(undefined, '--handle'));
  const leaving = memberAt(manifest, handle);
  let successor = options.successor;
  let finished = Boolean(options.finished);
  if (successor === undefined && !finished && !leaving.transition && leaving.state !== 'archived' && interactive && !options.yes) {
    const choice = await choose('Who takes over the work?', [
      { label: 'Nobody yet: choose later with ctx transition', value: null, recommended: true },
      ...activeMembers(manifest).filter(item => item.handle !== handle).map(item => ({ label: item.display_name + ' (' + item.handle + ')', value: item.handle })),
      { label: 'Nobody: the work is finished', value: false },
    ], 'successor');
    finished = choice === false;
    successor = choice || undefined;
  }
  const plan = offboardPlan(root, manifest, handle, successor, { finished });
  const { member, next } = plan;
  const sharepoint = manifest.storage.provider === 'sharepoint';
  const steps = sharepoint ? [
    'Check that OneDrive of ' + member.display_name + ' shows Up to date, so that nothing is left on that computer only.',
    'Remove the direct grants, group membership and old sharing links of ' + member.display_name + ' in SharePoint.',
    ...(plan.curator && next ? ['Give ' + next.display_name + ' Contribute on knowledge/ for the wiki.'] : []),
    'After the move, inspect permissions at archive/' + handle + '.',
  ] : [];
  if (options.json) {
    print({ member: handle, successor: next?.handle ?? null, finished, from: plan.from, to: plan.to, files: plan.files, open_questions: plan.questions,
      decision_scopes: plan.authorities, delegated_scopes: plan.delegated, checklist: steps });
  } else {
    console.log('\n' + member.display_name + ' leaves ' + manifest.context_name);
    console.log('  Folder:     moves to ' + plan.to);
    console.log('  Work:       ' + (next ? next.display_name + ' takes over. Their assistant offers to copy the records at the next session'
      : finished ? 'finished. The records become history' : 'nobody yet. The records stay in comparisons until you choose somebody with ctx transition'));
    if (plan.authorities.length) console.log('  Decisions:  ' + plan.authorities.join(', ') + (next ? ' pass to ' + next.display_name : ' have no active owner. Set one with ctx team'));
    if (plan.delegated.length) console.log('  Delegate:   ' + member.display_name + ' no longer approves ' + plan.delegated.join(', '));
    if (plan.curator) console.log('  Wiki:       curators are now ' + plan.manifest.knowledge.curators.join(', '));
    if (plan.passed.length) console.log('  Also open:  the records of ' + plan.passed.join(', ') + (next ? ' pass on too' : ' wait for somebody again'));
    if (steps.length) console.log('In SharePoint and OneDrive:');
    for (const step of steps) console.log('  - ' + step);
  }
  if (sharepoint && options.yes && !options['confirm-revocation']) throw new Error('Confirm that the last changes are synced and SharePoint access is removed with --confirm-revocation');
  if (sharepoint && !options['confirm-revocation'] && interactive && !await confirm('Are the last changes synced and the access removed?')) {
    console.log('Nothing was changed. Do these steps first, then run ctx offboard again.');
    return;
  }
  if (!await approved('Archive the folder of ' + member.display_name + '?')) return;
  applyOffboard(root, manifest, plan);
  console.log('Archived at ' + plan.to + '.');
}

// The successor copies the records into their own folder, as one commit.
async function takeover(context) {
  const pending = pendingTakeovers(context.root, context.manifest, context.member.handle);
  if (!pending.length) {
    console.log('Nothing to take over.');
    return;
  }
  const from = options.from ?? (pending.length === 1 ? pending[0].from : interactive
    ? await choose('Whose records?', pending.map(item => ({ label: item.display_name + ' (' + item.from + ')', value: item.from }))) : required(undefined, '--from HANDLE'));
  const plan = planTakeover(context, from);
  const { report } = plan;
  if (options.json) print({ ...report, unsaved: plan.edited });
  else {
    const list = items => items.map(item => item.id + ' (by ' + item.by + ')').join(', ');
    console.log('From ' + plan.former.display_name + ' into ' + context.zone);
    console.log('  Records:    ' + report.records + '. The originals stay in archive/' + from);
    if (report.notes.length) console.log('  Notes:      state, questions and handoff go to context/handover-' + from + '/ to merge with yours');
    if (report.superseded.length) console.log('  Replaced:   ' + list(report.superseded) + ' become superseded');
    if (report.waiting.length) console.log('  In draft:   ' + list(report.waiting) + ' stay current until the replacement is final');
    if (report.renumbered.length) console.log('  New IDs:    ' + report.renumbered.length + ' record(s), because you already use the same IDs');
    if (report.skills.length) console.log('  Own skills: ' + report.skills.join(', ') + ' go to my-skills/. Read them before ctx skills sync');
    if (report.skipped_skills.length) console.log('  Kept yours: ' + report.skipped_skills.join(', '));
    if (report.left_in_archive.length) console.log('  Left there: possible conflict copies ' + report.left_in_archive.join(', '));
    if (plan.edited.length) console.log('  First save or set aside your unsaved changes in: ' + plan.edited.join(', '));
  }
  if (!await approved('Take over these records?', true)) return;
  applyTakeover(plan);
  if (!options.json) console.log('Saved as its own commit.');
  const result = checkZone(context);
  if (!options.json) printCheck(result);
}

// One upgrade for the whole team: the manifest names the kit version and .ctx/kit holds its code.
// Each member's agent sees the new version at the start of the next session and upgrades that zone.
async function publishKit(root, manifest) {
  if (compareVersions(version, manifest.template_version) < 0) {
    throw new Error('This computer has kit ' + version + ' and the team uses ' + manifest.template_version + '. Install the newer kit first: npm install -g github:yonchul/team-context-kit');
  }
  const kit = teamKit(root);
  const publish = manifest.template_version !== version;
  const copy = !kit.ok || kit.version !== version;
  if (!publish && !copy) {
    console.log('The team manifest and the team copy in .ctx/kit are at ' + version + '.');
    return;
  }
  const next = { ...manifest, template_version: version };
  if (publish) showDiff([{ relative: 'manifest.json', before: jsonWrite(manifest), after: jsonWrite(next) }]);
  console.log('Team version: ' + manifest.template_version + (publish ? ' -> ' + version : ''));
  console.log('Team copy:    ' + (kit.ok ? kit.version : kit.problem) + ' -> ' + version + ' in ' + path.join(root, '.ctx', 'kit'));
  if (!await approved('Publish kit ' + version + ' to the team?', true)) return;
  assertManifestUnchanged(root, manifest);
  installKit(root);
  if (publish) atomicWrite(zonePath(root, 'manifest.json'), jsonWrite(next));
  console.log('Published kit ' + version + '. Members get it through OneDrive. Their agent runs ctx upgrade at the start of the next session.');
  console.log('Follow the rollout with ctx status in the team folder.');
}

async function upgradeZone(context, { skills, message } = {}) {
  const plan = planUpgrade(context, { replaceChecker: options['replace-checker'], skills });
  showDiff([...plan.changes, ...plan.conflicts.filter(item => item.installed).map(item => ({
    relative: item.file, before: item.installed, after: item.replacement,
  }))]);
  for (const conflict of plan.conflicts) console.error(conflict.file + ': ' + conflict.reason);
  if (plan.conflicts.length) {
    console.error('Nothing was changed. Show these conflicts to the zone owner and decide with them.');
    process.exitCode = 1;
    return;
  }
  if (!plan.changes.length) {
    refreshWorkspace(context, options.state);
    console.log(skills ? 'Nothing to change.' : 'Managed blocks are current at ' + plan.version);
    return;
  }
  if (!await approved(skills ? 'Apply this skill change?' : 'Apply the managed block update?', true)) return;
  const paths = plan.changes.map(change => change.relative);
  let edited = [];
  let tracked = true;
  try {
    edited = status(context.zone).map(item => item.path).filter(file => paths.includes(file));
  } catch {
    tracked = false;
  }
  applyUpgrade(plan);
  refreshWorkspace(context, options.state);
  const target = zoneIdentity(context.zone).template_version;
  console.log((skills ? 'Updated: ' : 'Updated to kit ' + target + ': ') + describePaths(plan.changes));
  if (!tracked) return;
  if (edited.length) {
    console.log('These files also had unsaved edits: ' + edited.join(', ') + '. Review them in Source Control and commit the update on its own.');
    return;
  }
  // The update goes into history as its own commit, apart from the owner's notes.
  if (options.commit || await confirm('Save the update as its own commit?', true)) {
    commitPaths(context.zone, paths, message ?? 'Upgrade kit templates to ' + target);
    console.log('Saved the update as its own commit.');
  } else {
    console.log('Commit the updated files on their own before other changes.');
  }
}

// One line for an update: other files by path, skills by name, since each skill sits in four assistant folders.
function describePaths(changes) {
  const files = [];
  const skillChanges = new Map();
  for (const change of changes) {
    const match = change.relative.match(/^\.(?:github|agents|claude|cursor)\/skills\/([^/]+)\//);
    if (!match) files.push(change.relative);
    else skillChanges.set(match[1], change.after === undefined ? 'removed' : change.before === undefined ? 'added' : 'updated');
  }
  const groups = ['added', 'updated', 'removed'].map(kind => [kind, [...skillChanges].filter(([, value]) => value === kind).map(([name]) => name)])
    .filter(([, names]) => names.length).map(([kind, names]) => 'skills ' + kind + ': ' + names.join(', '));
  return [files.join(', '), ...groups].filter(Boolean).join('; ');
}

// Commit exactly these paths. A deleted file that Git never tracked has nothing to commit.
function commitPaths(zone, paths, message) {
  const tracked = git(zone, ['ls-files', '--', ...paths]).stdout.split('\n').filter(Boolean);
  const files = paths.filter(file => fs.existsSync(zonePath(zone, file)) || tracked.includes(file));
  if (!files.length) return;
  git(zone, ['add', '-A', '--', ...files]);
  git(zone, ['commit', '--only', '-m', message, '--', ...files]);
}

function printSkills(context) {
  const identity = zoneIdentity(context.zone);
  const set = skillSet(context.member, identity?.skills, context.manifest);
  const personal = planPersonalSync(context.zone, identity);
  const installed = new Set(set.all);
  const available = catalogNames().filter(name => !installed.has(name));
  const report = {
    roles: context.member.roles, matched_roles: set.roles, custom_roles: set.custom,
    core: set.core, wiki: set.wiki, role: set.role, added: set.added, removed: set.removed,
    personal: personalSkills(context.zone).map(skill => ({ name: skill.name, ...(skill.problem ? { problem: skill.problem } : {}) })),
    personal_out_of_sync: personal.changed,
    available: available.map(name => ({ name, description: skillDescription(name) })),
  };
  if (options.json) return print(report);
  const line = (label, list) => console.log(label.padEnd(11) + (list.length ? list.join(', ') : 'none'));
  console.log('Roles:     ' + context.member.roles.join(', ') + (set.custom.length ? ' (' + set.custom.join(', ') + ': core skills only)' : ''));
  line('Core:', set.core);
  if (set.wiki.length) line('Wiki:', set.wiki);
  line('For roles:', set.role);
  line('Added:', set.added);
  line('Removed:', set.removed);
  line('My skills:', report.personal.map(skill => skill.name + (skill.problem ? ' (' + skill.problem + ')' : '')));
  if (personal.changed) console.log('           Not yet copied to the assistant folders: run ctx skills sync');
  console.log('\nMore skills you can add with ctx skills add NAME:');
  // People get one short line per skill, once, under the first role that has it. Agents read full descriptions with --json.
  const listed = new Set();
  for (const role of roleCatalog().roles) {
    const items = report.available.filter(item => role.skills.includes(item.name) && !listed.has(item.name));
    if (!items.length) continue;
    console.log('  ' + role.label);
    for (const item of items) {
      listed.add(item.name);
      console.log('    ' + item.name.padEnd(26) + ' ' + item.description.split(/: |\. Use when/)[0]);
    }
  }
  if (!listed.size) console.log('  none');
}

async function skillsCommand(context, subcommand, names) {
  if (!subcommand || subcommand === 'list') return printSkills(context);
  if (subcommand === 'sync') {
    const plan = planPersonalSync(context.zone, zoneIdentity(context.zone));
    for (const item of plan.problems) console.error('my-skills/' + item.name + ': ' + item.problem);
    if (!plan.changed) {
      console.log('Your skills are already copied to the assistant folders' + (plan.synced.length ? ': ' + plan.synced.join(', ') : '. my-skills/ is empty.'));
      if (plan.problems.length) process.exitCode = 1;
      return;
    }
    applyPersonalSync(context.zone, plan);
    console.log('Copied ' + (plan.synced.join(', ') || 'no skills') + ' to ' + agentDirs.map(dir => dir + '/skills').join(', ') +
      (plan.removes.length ? '; removed ' + plan.removes.length + ' outdated file(s)' : '') + '. Commit them with your other changes.');
    if (plan.problems.length) process.exitCode = 1;
    return;
  }
  if (!['add', 'remove'].includes(subcommand)) throw new Error('Use ctx skills, ctx skills add NAME, ctx skills remove NAME or ctx skills sync');
  if (!names.length) throw new Error('Name the skills, for example: ctx skills ' + subcommand + ' ctx-edge-cases');
  assertZoneCurrent(context);
  if (context.manifest.template_version !== version) throw new Error('Run ctx upgrade first.');
  const identity = zoneIdentity(context.zone);
  const set = skillSet(context.member, identity.skills, context.manifest);
  const choices = cleanChoices(identity.skills);
  for (const name of names) {
    if (set.core.includes(name)) throw new Error(name + ' is a core skill that every member keeps');
    if (set.wiki.includes(name)) throw new Error(name + ' comes with the team wiki');
    if (!catalogNames().includes(name)) throw new Error('No skill ' + name + ' in the kit. See ctx skills for the list.');
    if (subcommand === 'add') {
      choices.removed = choices.removed.filter(item => item !== name);
      if (!set.role.includes(name) && !choices.added.includes(name)) choices.added.push(name);
    } else {
      choices.added = choices.added.filter(item => item !== name);
      if (memberRoles(context.member).matched.some(role => role.skills.includes(name)) && !choices.removed.includes(name)) choices.removed.push(name);
    }
  }
  await upgradeZone(context, { skills: choices, message: (subcommand === 'add' ? 'Add skills: ' : 'Remove skills: ') + names.join(', ') });
}

async function repoCommand(context, subcommand, paths) {
  const current = linkedRepos(devicePaths(context.root, context.manifest, context.member.handle, options.state));
  if (!subcommand || subcommand === 'list') {
    if (options.json) return print({ repos: current });
    console.log(current.length ? current.join('\n') : 'No code repositories linked on this computer. Add one with ctx repo add PATH.');
    return;
  }
  if (!['add', 'remove'].includes(subcommand) || paths.length !== 1) throw new Error('Use ctx repo add PATH or ctx repo remove PATH');
  const target = fs.realpathSync(path.resolve(expandHome(paths[0])));
  let next;
  if (subcommand === 'add') {
    if (!fs.statSync(target).isDirectory()) throw new Error('Not a folder: ' + target);
    if (inside(context.root, target) || inside(target, context.root)) throw new Error('Link a code repository outside the team library');
    next = [...new Set([...current, target])];
  } else {
    if (!current.includes(target)) throw new Error('Not linked: ' + target);
    next = current.filter(item => item !== target);
  }
  saveRepos(context, options.state, next);
  const refreshed = refreshWorkspace(context, options.state);
  console.log((subcommand === 'add' ? 'Linked ' : 'Unlinked ') + target + (refreshed ? '. The workspace shows linked code read-only; reopen it in VS Code.' :
    '. Run ctx join on this computer to create the workspace.'));
}

async function askCurators(manifest, checked) {
  const members = activeMembers(manifest);
  for (;;) {
    const picked = await pickMany('Who may change the wiki?', members.map(item => ({ label: item.display_name + ' (' + item.handle + ')', value: item.handle })), { checked, help: 'curators' });
    if (picked.length) return picked;
    console.error('  Choose at least one curator.');
  }
}

// The administrator turns the wiki on: the manifest key, the folder and the SharePoint steps.
async function wikiInit() {
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  if (manifest.template_version !== version) throw new Error('The team uses kit ' + manifest.template_version + ' and this computer has ' + version + '. Run ctx upgrade --team first.');
  if (wikiSettings(manifest)) {
    installWiki(root);
    console.log('The team already has a wiki in ' + path.join(root, wikiDir) + '. Missing starter files were added. Change the curators with ctx team.');
    return;
  }
  if (!activeMembers(manifest).length) throw new Error('Add members with ctx onboard first: the wiki needs a curator');
  const own = path.relative(root, fs.realpathSync(process.cwd())).split(path.sep);
  const guess = own[0] === 'members' ? [own[1]] : activeMembers(manifest).length === 1 ? [activeMembers(manifest)[0].handle] : [];
  if (!options.curator && !interactive && !guess.length) throw new Error('Provide --curator HANDLE');
  const curators = options.curator ?? (interactive ? await askCurators(manifest, guess) : guess);
  const plan = planTeamSettings(manifest, { knowledge: await askWiki(curators) });
  console.log('\nChanges:');
  for (const line of plan.summary) console.log('  - ' + line);
  if (!await approved('Create the wiki?', true)) return;
  assertManifestUnchanged(root, manifest);
  installWiki(root);
  applyTeamSettings(root, plan);
  console.log('Created ' + path.join(root, wikiDir) + '. Every assistant gets the wiki skills at the start of its next session (ctx status, then ctx upgrade).');
  printWikiAccess(root, plan.next);
}

function printWikiCheck(result) {
  for (const item of result.errors) console.log('ERROR ' + item.file + ': ' + item.reason);
  for (const item of result.warnings) console.log('WARNING ' + item.file + ': ' + item.reason);
  console.log(result.pages.length + ' pages, ' + result.sources.size + ' sources, ' + result.errors.length + ' errors, ' + result.warnings.length + ' warnings');
}

async function wikiCommand(subcommand = 'status') {
  if (subcommand === 'init') return wikiInit();
  if (!['status', 'check', 'start', 'finish', 'cancel'].includes(subcommand)) throw new Error('Use ctx wiki init, status, check, start, finish or cancel');
  const root = teamRoot(path.resolve(options.root ?? process.cwd()));
  const manifest = manifestAt(root);
  const settings = wikiSettings(manifest);
  if (!settings) throw new Error('This team has no wiki. The administrator creates it with ctx wiki init.');
  const inbox = () => inboxItems(root);
  if (subcommand === 'status') {
    const turn = readTurn(root);
    if (options.json) return print({ ...settings, folder: path.join(root, wikiDir), turn: turn ?? null, inbox: inbox() });
    console.log('Wiki:      ' + path.join(root, wikiDir) + ', in ' + settings.language);
    console.log('Curators:  ' + settings.curators.join(', '));
    console.log('Session:   ' + (turn ? turn.handle + ' is working since ' + (turn.started_at ?? 'an unknown time') : 'free'));
    console.log('Inbox:     ' + (inbox().join(', ') || 'empty'));
    return;
  }
  if (subcommand === 'check') {
    const result = checkWiki(root, manifest);
    if (options.json) print({ pages: result.pages.length, sources: result.sources.size, errors: result.errors, warnings: result.warnings });
    else printWikiCheck(result);
    process.exitCode = result.errors.length ? 1 : 0;
    return;
  }
  const context = contextFromOptions();
  assertZoneCurrent(context);
  if (subcommand === 'start') {
    const started = startSession(context, { state: options.state, takeOver: options['take-over'] });
    refreshWorkspace(context, options.state);
    console.log(started.resumed ? 'Your wiki session is still open.' : 'Wiki session started' + (started.replaced ? '. It replaces the open session of ' + started.replaced + '; their unfinished edits are now part of the wiki, so check them' : '') + '.');
    if (manifest.storage.provider === 'sharepoint' && !started.resumed) console.log('Wait until OneDrive shows Up to date, then run ctx wiki status: it must still name you.');
    console.log('Language:  ' + settings.language + (settings.rules ? '\nRules:     ' + settings.rules : ''));
    console.log('Inbox:     ' + (inbox().join(', ') || 'empty'));
    console.log('When the pages are ready: ctx wiki finish');
    return;
  }
  const plan = planFinish(context, { state: options.state });
  if (options['review-id'] !== undefined && options['review-id'] !== plan.tree) throw new Error('The wiki changed after the review. Review it again without --yes.');
  if (plan.diff) console.log(plan.diff);
  for (const item of plan.files) console.log(item.action.padEnd(8) + ' ' + item.path);
  if (subcommand === 'cancel') {
    console.log(plan.files.length ? 'These changes will be dropped. Files moved to originals/ stay there.' : 'This session changed nothing.');
    console.log('Review ID: ' + plan.tree);
    if (!await approved('Drop the changes and close the session?')) return;
    cancelSession(context, plan, options.state);
    console.log('Closed the session without changes.');
    return;
  }
  printWikiCheck(plan.check);
  if (plan.check.errors.length) {
    console.error('Nothing was published. Fix the errors and run ctx wiki finish again.');
    process.exitCode = 1;
    return;
  }
  if (plan.files.length && plan.index.length) console.log('Changes in wiki/index.md:\n' + plan.index.map(line => '  ' + line).join('\n'));
  console.log('Review ID: ' + plan.tree);
  const message = !plan.files.length ? '' : plainText(options.message ?? (options.yes ? undefined : await ask('What did this session add?', 'Wiki update')) ?? 'Wiki update', 'Message');
  if (!await approved(plan.files.length ? 'Publish these changes and close the session?' : 'Nothing changed. Close the session?', true)) return;
  applyFinish(plan, { message, context, state: options.state });
  console.log('Session closed.' + (plan.files.length ? ' The index and the log are up to date.' : '') +
    (manifest.storage.provider === 'sharepoint' ? ' Keep the computer on until OneDrive shows Up to date; then another curator can start.' : ''));
}

function printStatus(report) {
  if (options.json) return print(report);
  const lines = [];
  if (report.view === 'none') {
    lines.push('Not in a team folder.');
    for (const team of report.teams) lines.push('Team on this computer: ' + team.name + ' (' + team.root + ')');
  } else {
    lines.push('Team:      ' + report.team.name + ' (' + report.team.root + ')');
    lines.push('Kit:       ' + report.kit.running + ' from ' + report.kit.from + '; team version ' + report.team.version +
      '; team copy ' + (report.kit.team_copy ?? report.kit.team_copy_problem) +
      (report.view === 'team' ? '; latest ' + (report.kit.latest ?? 'unknown (' + report.kit.latest_problem + ')') : ''));
  }
  if (report.view === 'member') {
    const { member } = report;
    lines.push('Member:    ' + member.handle + ', zone ' + (member.zone_version ?? 'unknown') + (member.joined_on_device ? ', joined on this computer' : ', not joined on this computer'));
    lines.push('Changes:   ' + (member.pending_changes === null ? member.git : member.pending_changes + ' unsaved'));
    lines.push('Teammates: ' + (member.peers.join(', ') || 'none'));
    const roles = { handing_over: 'you hand over to ', taking_over: 'you take over from ', returned: 'you are back; see what changed with ' };
    for (const item of report.transitions ?? []) lines.push('Handover:  ' + roles[item.as] + item.display_name);
    for (const item of report.takeovers ?? []) if (!item.ready) lines.push('Handover:  ' + item.reason);
    if (report.handover_notes) lines.push('Notes:     merge ' + report.handover_notes.join(', ') + ' into your own');
    if (report.skills) lines.push('Skills:    ' + (report.skills.roles.join(', ') || 'core only') + '; ' + report.skills.role.length + ' role, ' +
      report.skills.added.length + ' added, ' + report.skills.personal.length + ' personal (ctx skills)');
  }
  if (report.view === 'team') {
    const behind = report.members.filter(item => !item.current);
    lines.push('Members:   ' + report.members.length + (behind.length ? '; waiting to upgrade: ' + behind.map(item => item.handle + ' (' + (item.zone_version ?? 'unknown') + ')').join(', ') : '; all zones current'));
    for (const item of report.transitions) lines.push('Handover:  ' + item.from + ' -> ' + item.to + ', ' + item.kind + ' since ' + item.started);
    for (const item of report.handovers) lines.push('Handover:  ' + item.from + ' left; ' + (item.to ? item.to + ' has not copied the records yet' : 'nobody takes over yet'));
    if (report.undecided_scopes.length) lines.push('Decisions: no active owner for ' + report.undecided_scopes.join(', ') + ': ctx team');
    if (report.requests) lines.push('Requests:  ' + report.requests + ' waiting: ctx onboard');
  }
  console.log(lines.join('\n'));
  show('Next step', report.required_action === 'none' ? ['Nothing to do.'] : [report.reason, ...(report.next ? ['Run: ' + report.next] : [])].filter(Boolean));
}

async function statusCommand() {
  if (options.root || options.handle) {
    try {
      const context = contextFromOptions();
      return printStatus(memberStatus(context, { state: options.state }));
    } catch (error) {
      if (options.handle) throw error;
    }
  } else {
    try {
      return printStatus(memberStatus(ownZone(process.cwd()), { state: options.state }));
    } catch { /* not in a zone */ }
  }
  let root;
  try {
    root = teamRoot(path.resolve(options.root ?? process.cwd()));
  } catch {
    const teams = findTeams();
    return printStatus({ view: 'none', teams, required_action: 'join', reason: teams.length ? 'Connect to your team.' : 'No team folder found on this computer.', next: 'ctx join' });
  }
  return printStatus(await teamStatus(root, { offline: options.offline }));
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
  if (command === 'onboard' || command === 'member' && subcommand === 'add') return onboard();
  if (command === 'team') return team();
  if (command === 'transition') return transition();
  if (command === 'offboard') return offboard();
  if (command === 'upgrade' && options.team) {
    const root = teamRoot(path.resolve(options.root ?? process.cwd()));
    return publishKit(root, manifestAt(root));
  }
  if (command === 'status') return statusCommand();
  if (command === 'wiki') return wikiCommand(subcommand);
  if (command === 'demo') {
    return print(require('../lib/demo').demo({ parent: options.parent, state: options.state }));
  }
  if (!['workspace-path', 'doctor', 'upgrade', 'check', 'new-id', 'search', 'alignment', 'finding', 'review', 'archive', 'skills', 'repo', 'takeover'].includes(command)) {
    throw new Error('Unknown command. Use ctx --help.');
  }
  const context = contextFromOptions();
  if (['search', 'alignment', 'finding', 'new-id', 'archive', 'takeover'].includes(command)) assertZoneCurrent(context);
  if (command === 'workspace-path') {
    // Reading the map brings its teammate list up to date with the manifest.
    try { approvedPeers(context, options.state); } catch { /* reported by the commands that use it */ }
    console.log(devicePaths(context.root, context.manifest, context.member.handle, options.state).map);
  } else if (command === 'check') {
    process.exitCode = printCheck(checkZone(context));
  } else if (command === 'doctor') {
    const result = doctor(context, { reference: options.reference, syncStatus: options['sync-status'], requireCloud: options['require-cloud'] });
    for (const item of result.messages) console.log(item.level + ' [' + item.area + '] ' + item.detail);
    process.exitCode = result.ok ? 0 : 1;
  } else if (command === 'upgrade') {
    await upgradeZone(context);
  } else if (command === 'skills') {
    await skillsCommand(context, subcommand, args.slice(2));
  } else if (command === 'takeover') {
    await takeover(context);
  } else if (command === 'repo') {
    await repoCommand(context, subcommand, args.slice(2));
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

if (!delegated) main().catch(error => {
  console.error('ctx: ' + error.message);
  process.exitCode = 1;
}).finally(() => prompt?.close());
