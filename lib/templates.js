'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { definitions, sections, renderRecord, metadata } = require('./records');
const { jsonWrite, walk, digest, writeNew, zonePath } = require('./files');
const { version } = require('../package.json');
const { skillSet, skillSources, frontMatter, agentDirs } = require('./skills');
const { wikiSettings } = require('./wiki');

const assets = path.join(__dirname, '..', 'assets');
const normalizeLF = text => text.replace(/\r\n/g, '\n');
// Git on Windows may check shipped files out with CRLF and an editor may add a BOM.
// Every shipped text is read as LF without a BOM so front matter and digests match on all systems.
const readShipped = file => normalizeLF(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
const readAsset = relative => readShipped(path.join(assets, relative));
const marker = /^<!-- ctx:managed:begin v=([^\s]+) -->\n[\s\S]*?^<!-- ctx:managed:end -->$/gm;
const wrap = body => '<!-- ctx:managed:begin v=' + version + ' -->\n' + body.trim() + '\n<!-- ctx:managed:end -->';
function block(text) {
  const matches = [...normalizeLF(text).matchAll(marker)];
  if (matches.length !== 1) throw new Error('expected exactly one managed block');
  return matches[0];
}

function managedFiles(team, member, choices) {
  const files = new Map();
  const add = (file, body, prefix = '') => files.set(file, prefix + wrap(body) + '\n');
  add('AGENTS.md', readAsset('AGENTS.md').replaceAll('{{TEAM}}', () => team.team_id)
    .replaceAll('{{HANDLE}}', () => member.handle));
  add('START-HERE.md', readAsset('START-HERE.md').replaceAll('{{HANDLE}}', () => member.handle));
  add('.github/copilot-instructions.md', '# Team context\n\nFor activities in this zone, read this zone’s AGENTS.md and follow its startup and write boundaries. Use the installed ctx skills when relevant.');
  add('CLAUDE.md', '@AGENTS.md');
  for (const file of walk(path.join(assets, 'rules'))) add('rules/' + file, readAsset('rules/' + file));
  // The wiki rules ship with the kit: a document in knowledge/ cannot change a curator's instructions.
  if (wikiSettings(team)) add('rules/WIKI.md', readAsset('wiki/WIKI.md'));
  // The core skills, the skills of the member's roles and the owner's own choices (ctx skills add and remove).
  // The kit owns these files; the owner's own skills live in my-skills/ and are never written here.
  for (const name of skillSet(member, choices, team).all) {
    for (const [file, source] of skillSources(name)) {
      const meta = frontMatter(source);
      if (file !== 'SKILL.md' || !meta || meta.fields.name !== name) throw new Error('Invalid skill front matter: ' + name + '/' + file);
      for (const directory of agentDirs) {
        add(directory + '/skills/' + name + '/' + file, source.slice(meta.end), source.slice(0, meta.end) + '\n');
      }
    }
  }
  return files;
}

function recordTemplate(prefix) {
  const [, kind] = definitions[prefix];
  const data = metadata(prefix, prefix + '-YYYYMMDD-XXXX', '<your handle>', '<title>', 'YYYY-MM-DD');
  let headings = ['Summary', 'Evidence and limitations', 'Related records', 'Next step'];
  if (prefix === 'SRC') {
    Object.assign(data, {
      source_type: '<meeting | email | chat | document | code | observation>',
      author: '<speaker or author>', event_date: 'unknown', captured_at: 'YYYY-MM-DD',
      acquisition: '<how accessed>', source_version: 'unknown',
      source_locator: '<permalink and section, speaker and timestamp, or file/symbol and SHA>',
      source_language: 'en',
    });
    headings = ['Provenance', 'Permitted excerpt', 'Reliability and limitations'];
  }
  if (prefix === 'DEC' || prefix === 'ADR') {
    Object.assign(data, {
      recorded_by: '<recorder>', decided_by: 'unknown', decided_at: 'unknown', decision_scope: 'unknown',
      decision_source_id: 'unknown', decision_locator: 'unknown', participants: [], conclusion: 'unknown',
    });
    headings = ['Context', 'Decision', 'Alternatives and rationale', 'Consequences', 'Provenance', 'Review conditions'];
  }
  if (prefix === 'FND') {
    Object.assign(data, { records: [], revisions: [], class: 'insufficient_evidence', question: '<one question>', ask: '<responsible person>' });
    headings = ['Evidence A', 'Evidence B', 'Practical consequence', 'Discussion and resolution'];
  }
  if (prefix === 'MTG') headings = ['Participants and source', 'Discussion by topic', 'Reported decisions', 'Actions', 'Open questions'];
  if (prefix === 'SES') {
    data.evidence_state = 'not_applicable';
    headings = ['Request and sources', 'Changes', 'Verification', 'Outstanding questions', 'Next step'];
  }
  if (prefix === 'PRD') headings = ['Problem and goals', 'Users and scenarios', 'Scope', 'Requirements', 'Dependencies and risks', 'Approval'];
  return renderRecord(data, '\n# <' + kind + ' title>\n\n' + headings.map(item => '## ' + item + '\n').join('\n'));
}

function zoneFiles(team, member, choices) {
  const files = managedFiles(team, member, choices);
  const managed = Object.fromEntries([...files].map(([file, text]) => [file, digest(block(text)[0])]));
  const identity = { schema_version: 1, team_id: team.team_id, handle: member.handle, template_version: version, managed };
  files.set('.ctx-zone.json', '');
  files.set('.gitattributes', '* text=auto eol=lf\n');
  files.set('.gitignore', 'temp/\n.DS_Store\n.ctx-*.pending\n');
  files.set('README.md', '# My context\n\nOpen the generated workspace in VS Code. Open [the context index](context/INDEX.md) and start with the latest handoff.\n');
  files.set('CHANGELOG.md', '# Changelog\n\n## Bootstrap\n\nPersonal context created from kit ' + version + '.\n');
  files.set('context/INDEX.md', '# Context index\n\n- [Project](PROJECT.md)\n- [State](STATE.md)\n- [Handoff](HANDOFF.md)\n- [Open questions](OPEN-QUESTIONS.md)\n\n## Registers\n\n' +
    [...sections, 'archive', 'inbox'].map(dir => '- [' + dir + '](../' + dir + '/README.md)').join('\n') + '\n');
  files.set('context/PROJECT.md', '# Project\n\nTeam ID: ' + team.team_id + '\n\n## Goals and scope\n\nUnknown. Add sourced goals and boundaries here.\n\n## Governance\n\nSee the current team manifest and team guide through the workspace map.\n');
  files.set('context/STATE.md', '# Current state\n\nAdd dated state by topic with source links.\n');
  files.set('context/HANDOFF.md', '# Handoff\n\n## Startup\n\nNext: Review the project scope and add approved sources as they become available.\n\n## Peer review continuation\n\nRecord each partial scan’s handle, HEAD, last reviewed path, and next step.\n');
  files.set('context/OPEN-QUESTIONS.md', '# Open questions\n\n| ID | Question | Ask | Sources | Status |\n| --- | --- | --- | --- | --- |\n');
  files.set('context/peers-seen.json', jsonWrite({ schema_version: 1, peers: {} }));
  for (const section of [...sections, 'archive', 'inbox']) {
    files.set(section + '/README.md', '# ' + section[0].toUpperCase() + section.slice(1) +
      '\n\n| Record | Title | Status |\n| --- | --- | --- |\n');
  }
  files.set('sources/attachments/README.md', '# Approved attachments\n\n| Path | Format | Bytes | SHA-256 |\n| --- | --- | --- | --- |\n');
  files.set('templates/README.md', '# Record templates\n\nCopy a template into its section, generate a fresh ID with the kit, update the metadata and section register, then run the checker.\n');
  for (const prefix of Object.keys(definitions)) {
    if (prefix !== 'GAP') files.set('templates/' + definitions[prefix][1] + '.md', recordTemplate(prefix));
  }
  files.set('scripts/README.md', '# Checker\n\nFrom your personal zone run `node scripts/check_context.js`. Requires Node.js 22 or later.\n');
  files.set('scripts/check_context.js', "'use strict';\n\nconst { ownZone } = require('./lib/model');\nconst { checkZone, printCheck } = require('./lib/check');\ntry {\n  process.exitCode = printCheck(checkZone(ownZone(__dirname)));\n} catch (error) {\n  console.error(error.message);\n  process.exitCode = 1;\n}\n");
  for (const file of ['files.js', 'model.js', 'records.js', 'check.js']) {
    files.set('scripts/lib/' + file, readShipped(path.join(__dirname, file)));
  }
  // Baselines let an upgrade tell kit checker code from an owner's local edit.
  identity.scripts = Object.fromEntries([...files].filter(([file]) => file.startsWith('scripts/') && file.endsWith('.js'))
    .map(([file, contents]) => [file, digest(contents.toString())]));
  files.set('.ctx-zone.json', jsonWrite(identity));
  return files;
}

function installZone(zone, files) {
  fs.mkdirSync(zone, { recursive: true });
  const entries = [...files];
  const identity = entries.find(([file]) => file === '.ctx-zone.json');
  for (const [file, contents] of [identity, ...entries.filter(item => item !== identity)]) {
    writeNew(zonePath(zone, file), contents);
  }
  for (const folder of ['temp']) fs.mkdirSync(zonePath(zone, folder), { recursive: true });
}

function teamGuide(team) {
  return [
    '# ' + team.context_name.replace(/\s+/g, ' '), '',
    'The team manifest is the current directory of zones, glossary, and decision authority. Administrators maintain it.',
    'Contact zone owners through the corporate directory. The owner maintains their zone. Team members receive read access.', '',
    '## Approved collaboration', '',
    'Allowed clients: ' + (team.allowed_ai_clients.join(', ') || 'pending IT approval') + '.',
    ...(team.ai_configuration ? ['Approved configuration: ' + team.ai_configuration] : []),
    ...(team.data_policy ? ['Permitted project data: ' + team.data_policy] : []),
    'Keep raw transcripts, private drafts and personal data in the approved source system. Save only permitted minimum excerpts with locators.',
    'The agent reads authorized project records during a session. Findings and Git history, including stash, are visible to zone readers.',
    'Saved files become visible after sync. Read activity and private discussions have no separate kit journal.', '',
    ...(wikiSettings(team) ? ['## Domain wiki', '', 'The folder knowledge/ holds the team\'s reference knowledge. Start with knowledge/wiki/index.md. To add a document or a link, ask your assistant or put it into knowledge/inbox/. The manifest lists the curators under knowledge.', ''] : []),
  ].join('\n');
}

module.exports = { version, managedFiles, block, normalizeLF, zoneFiles, installZone, teamGuide };
