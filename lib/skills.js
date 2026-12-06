'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { walk, zonePath, atomicWrite, jsonWrite, inside } = require('./files');
const { wikiSettings } = require('./wiki');

const assets = path.join(__dirname, '..', 'assets');
// Each assistant reads skills from its own folder, so every skill is written to all four.
const agentDirs = ['.github', '.agents', '.claude', '.cursor'];
const personalDir = 'my-skills';
const namePattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const isSkillPath = relative => agentDirs.some(dir => relative.startsWith(dir + '/skills/'));
const readText = file => fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');

// Skills every member gets live in assets/skills; skills handed out by role or on request in assets/catalog.
const folderNames = dir => fs.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
const coreSkills = () => folderNames(path.join(assets, 'skills'));
const catalogNames = () => folderNames(path.join(assets, 'catalog'));
// Skills of the optional domain wiki: the first group for every member, the second for its curators.
const wikiSkills = { everyone: ['ctx-domain', 'ctx-wiki-submit'], curators: ['ctx-wiki-ingest', 'ctx-wiki-lint'] };
const wikiNames = [...wikiSkills.everyone, ...wikiSkills.curators];
const skillDir = name => path.join(assets, coreSkills().includes(name) ? 'skills' : wikiNames.includes(name) ? 'wiki/skills' : 'catalog', name);

function frontMatter(text) {
  if (!text.startsWith('---\n')) return undefined;
  const end = text.indexOf('\n---\n', 4);
  if (end < 0) return undefined;
  const fields = {};
  for (const line of text.slice(4, end).split('\n')) {
    const match = line.match(/^([a-z-]+):\s*(.*)$/);
    if (!match) continue;
    const value = match[2].trim();
    fields[match[1]] = /^'.*'$/.test(value) ? value.slice(1, -1).replaceAll("''", "'") : /^".*"$/.test(value) ? value.slice(1, -1) : value;
  }
  return { fields, end: end + 5 };
}

function skillDescription(name) {
  return frontMatter(readText(path.join(skillDir(name), 'SKILL.md')))?.fields.description ?? '';
}

let cachedRoles;
function roleCatalog() {
  if (cachedRoles) return cachedRoles;
  const data = JSON.parse(fs.readFileSync(path.join(assets, 'roles.json'), 'utf8'));
  const known = new Set(catalogNames());
  for (const role of data.roles) {
    for (const skill of role.skills) if (!known.has(skill)) throw new Error('roles.json: ' + role.key + ' names unknown skill ' + skill);
  }
  cachedRoles = data;
  return data;
}

const normalizeRole = text => String(text).toLowerCase().replace(/[\s_\-/.,()]+/g, ' ').trim();

// A role typed by hand still counts when it matches a label or an alias: "BA", "business-analyst" and
// "Business Analyst" are one role. Anything else is a custom role and gets the core skills only.
function matchRole(text) {
  const wanted = normalizeRole(text);
  return roleCatalog().roles.find(role => [role.key, role.label, ...role.aliases].some(name => normalizeRole(name) === wanted));
}

function memberRoles(member) {
  const matched = [];
  const custom = [];
  for (const text of member.roles ?? []) {
    const role = matchRole(text);
    if (role && !matched.includes(role)) matched.push(role);
    if (!role) custom.push(text);
  }
  return { matched, custom };
}

const cleanChoices = choices => ({
  added: [...new Set(choices?.added ?? [])].filter(name => catalogNames().includes(name)).sort(),
  removed: [...new Set(choices?.removed ?? [])].filter(name => catalogNames().includes(name)).sort(),
});

// The skills a zone gets: the core set, the wiki's when the team has one, its roles' skills, and the owner's own additions and removals.
function skillSet(member, choices, team) {
  const { added, removed } = cleanChoices(choices);
  const { matched, custom } = memberRoles(member);
  const core = coreSkills();
  const settings = team && wikiSettings(team);
  const wiki = settings ? [...wikiSkills.everyone, ...(settings.curators.includes(member.handle) ? wikiSkills.curators : [])] : [];
  const fromRoles = [...new Set(matched.flatMap(role => role.skills))].filter(name => !removed.includes(name)).sort();
  const extra = added.filter(name => !fromRoles.includes(name) && !removed.includes(name));
  return {
    roles: matched.map(role => role.label), custom, core, wiki, role: fromRoles, added: extra, removed,
    all: [...core, ...wiki, ...fromRoles, ...extra],
  };
}

function skillSources(name) {
  const dir = skillDir(name);
  return walk(dir).map(file => [file, readText(path.join(dir, file))]);
}

// Personal skills: my-skills/<name>/ holds the owner's own skills. ctx skills sync copies each one to the
// assistants' skill folders. Kit upgrades never write to my-skills/ or to these copies.
function personalSkills(zone) {
  const root = zonePath(zone, personalDir);
  if (!fs.existsSync(root)) return [];
  const reserved = new Set([...coreSkills(), ...catalogNames()]);
  return fs.readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).map(entry => {
    const name = entry.name;
    const dir = path.join(root, name);
    let problem;
    if (!namePattern.test(name)) problem = 'use lowercase letters, digits and hyphens for the folder name';
    else if (name.startsWith('ctx-') || reserved.has(name)) problem = 'names starting with ctx- belong to the kit; rename the folder';
    else {
      const file = path.join(dir, 'SKILL.md');
      const meta = fs.existsSync(file) ? frontMatter(readText(file)) : undefined;
      if (!meta) problem = 'needs a SKILL.md that starts with front matter (name and description)';
      else if (meta.fields.name !== name) problem = 'the name in SKILL.md must be the folder name, ' + name;
      else if (!meta.fields.description) problem = 'SKILL.md needs a description that says when to use it';
    }
    return { name, dir, problem, files: problem ? [] : walk(dir) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// Copy each valid personal skill into the four assistant folders, so that each copy matches its source,
// and remove copies of personal skills that were deleted. A folder that already exists there and was not
// made by this command is left alone and reported.
function planPersonalSync(zone, identity) {
  const skills = personalSkills(zone);
  const tracked = new Set(identity?.personal_skills ?? []);
  const writes = [];
  const removes = [];
  const problems = skills.filter(skill => skill.problem).map(skill => ({ name: skill.name, problem: skill.problem }));
  const synced = [];
  for (const skill of skills.filter(item => !item.problem)) {
    const blocked = agentDirs.find(dir => !tracked.has(skill.name) && fs.existsSync(zonePath(zone, dir + '/skills/' + skill.name)) &&
      !mirrorMatches(zone, dir, skill));
    if (blocked) {
      problems.push({ name: skill.name, problem: blocked + '/skills/' + skill.name + ' already exists and was not made from my-skills; rename your skill' });
      continue;
    }
    synced.push(skill.name);
    for (const dir of agentDirs) {
      const target = dir + '/skills/' + skill.name;
      for (const file of skill.files) {
        const source = fs.readFileSync(path.join(skill.dir, file));
        const current = optionalBytes(zonePath(zone, target + '/' + file));
        if (!current || !current.equals(source)) writes.push({ relative: target + '/' + file, bytes: source });
      }
      if (fs.existsSync(zonePath(zone, target))) {
        for (const file of walk(zonePath(zone, target))) if (!skill.files.includes(file)) removes.push(target + '/' + file);
      }
    }
  }
  for (const name of tracked) {
    if (synced.includes(name) || skills.some(skill => skill.name === name && skill.problem)) continue;
    for (const dir of agentDirs) {
      const target = zonePath(zone, dir + '/skills/' + name);
      if (fs.existsSync(target)) for (const file of walk(target)) removes.push(dir + '/skills/' + name + '/' + file);
    }
  }
  const kept = [...tracked].filter(name => skills.some(skill => skill.name === name && skill.problem));
  const next = [...new Set([...synced, ...kept])].sort();
  return { writes, removes, problems, synced, next, changed: Boolean(writes.length || removes.length || JSON.stringify(next) !== JSON.stringify([...tracked].sort())) };
}

function mirrorMatches(zone, dir, skill) {
  const target = zonePath(zone, dir + '/skills/' + skill.name);
  const files = walk(target);
  return files.length === skill.files.length && skill.files.every(file =>
    optionalBytes(path.join(target, file))?.equals(fs.readFileSync(path.join(skill.dir, file))));
}

function optionalBytes(file) {
  try { return fs.readFileSync(file); } catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
}

function applyPersonalSync(zone, plan) {
  for (const { relative, bytes } of plan.writes) {
    const file = zonePath(zone, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    atomicWrite(file, bytes);
  }
  for (const relative of plan.removes) {
    const file = zonePath(zone, relative);
    fs.rmSync(file, { force: true });
    removeEmptyFolders(zone, path.dirname(file));
  }
  const identityPath = zonePath(zone, '.ctx-zone.json');
  const identity = JSON.parse(fs.readFileSync(identityPath, 'utf8'));
  const next = { ...identity, personal_skills: plan.next };
  if (!plan.next.length) delete next.personal_skills;
  if (JSON.stringify(next) !== JSON.stringify(identity)) atomicWrite(identityPath, jsonWrite(next));
}

// Remove a skill folder left empty, up to but not including <assistant>/skills.
function removeEmptyFolders(zone, dir) {
  let current = dir;
  while (inside(zone, current) && !agentDirs.some(name => current === zonePath(zone, name + '/skills'))) {
    try { fs.rmdirSync(current); } catch { return; }
    current = path.dirname(current);
  }
}

module.exports = {
  agentDirs, personalDir, isSkillPath, frontMatter, coreSkills, catalogNames, skillDescription, roleCatalog, matchRole, memberRoles,
  skillSet, cleanChoices, skillSources, personalSkills, planPersonalSync, applyPersonalSync, removeEmptyFolders,
};
