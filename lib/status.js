'use strict';

const fs = require('node:fs');
const { manifestAt, memberRelative } = require('./model');
const { zonePath, optionalRead } = require('./files');
const { zoneIdentity, planUpgrade } = require('./lifecycle');
const { skillSet, planPersonalSync } = require('./skills');
const { pendingRequests } = require('./onboarding');
const { devicePaths, approvedPeers } = require('./workspace');
const { awaitsTakeover, pendingTakeovers, memberTransitions } = require('./handover');
const { repo, status } = require('./git');
const { teamKit, zoneState, compareVersions, runningFromTeam, version } = require('./kit');

// The published kit version. Only ctx status at the team root asks for it, so members' computers never go online.
const latestUrl = 'https://raw.githubusercontent.com/yonchul/team-context-kit/main/package.json';
const installCommand = 'npm install -g github:yonchul/team-context-kit';

async function latestRelease({ url = process.env.CTX_LATEST_URL ?? latestUrl, timeout = 3000 } = {}) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { accept: 'application/json' } });
    if (!response.ok) return { checked: false, error: 'HTTP ' + response.status };
    const data = await response.json();
    if (typeof data?.version !== 'string') return { checked: false, error: 'no version in the response' };
    return { checked: true, version: data.version };
  } catch (error) {
    return { checked: false, error: error.name === 'TimeoutError' ? 'timed out' : error.message };
  }
}

function kitSummary(root) {
  const kit = teamKit(root);
  return {
    running: version, from: runningFromTeam(root) ? 'team copy' : 'this computer',
    team_copy: kit.ok ? kit.version : null, ...(kit.ok ? {} : { team_copy_problem: kit.problem }),
  };
}

// A member's view, from their personal zone. Works offline.
function memberStatus(context, { state } = {}) {
  const { root, manifest, member, zone } = context;
  const identity = zoneIdentity(zone);
  const kit = teamKit(root);
  const upgrade = zoneState({ zoneVersion: identity?.template_version ?? manifest.template_version, teamVersion: manifest.template_version, kit });
  const joined = Boolean(optionalRead(devicePaths(root, manifest, member.handle, state).map));
  let pending = null;
  let git = 'ok';
  try {
    repo(zone);
    pending = status(zone).length;
  } catch (error) {
    git = error.message;
  }
  let peers = [];
  if (joined) {
    try { peers = Object.keys(approvedPeers(context, state)).filter(handle => manifest.members.find(item => item.handle === handle).state !== 'archived'); } catch { peers = []; }
  }
  let action = upgrade.action;
  let next;
  let reason = upgrade.reason;
  if (action === 'upgrade') next = upgrade.command;
  let skills;
  if (identity) {
    const set = skillSet(member, identity.skills, manifest);
    const personal = planPersonalSync(zone, identity);
    skills = { roles: set.roles, custom_roles: set.custom, core: set.core, wiki: set.wiki, role: set.role, added: set.added, removed: set.removed,
      personal: personal.synced, personal_problems: personal.problems, personal_out_of_sync: personal.changed };
    // Same kit version, but the skills differ: the administrator changed the member's roles, or the zone missed files.
    if (action === 'none' && version === manifest.template_version) {
      try {
        const plan = planUpgrade(context);
        if (plan.changes.length || plan.conflicts.length) {
          action = 'upgrade';
          reason = 'The skills for your roles (' + (set.roles.join(', ') || 'core only') + ')' + (set.wiki.length ? ' or for the team wiki' : '') + ' changed. Preview and apply them.';
          next = 'ctx upgrade';
        }
      } catch { /* an unreadable zone is reported by ctx check and ctx doctor */ }
    }
    if (action === 'none' && personal.changed) {
      action = 'sync_skills';
      reason = 'Your own skills in my-skills/ changed and are not yet copied to the assistant folders.';
      next = 'ctx skills sync';
    }
  }
  if (action === 'none' && !joined) {
    action = 'join';
    reason = 'This computer has no workspace for your zone yet.';
    next = 'ctx join';
  }
  const transitions = memberTransitions(root, manifest, member);
  const takeovers = pendingTakeovers(root, manifest, member.handle);
  const ready = takeovers.find(item => item.ready);
  if (action === 'none' && ready) {
    action = 'take_over';
    reason = ready.display_name + ' left the team and you continue their work. Copy their records into your folder.';
    next = 'ctx takeover --from ' + ready.from;
  }
  // Notes a takeover left to merge into the owner's own state, questions and handoff.
  const notes = fs.existsSync(zonePath(zone, 'context')) ? fs.readdirSync(zonePath(zone, 'context')).filter(name => name.startsWith('handover-')).map(name => 'context/' + name) : [];
  return {
    view: 'member',
    team: { name: manifest.context_name, root, version: manifest.template_version },
    kit: kitSummary(root),
    member: { handle: member.handle, roles: member.roles, zone, zone_version: identity?.template_version ?? null, joined_on_device: joined, git, pending_changes: pending, peers },
    ...(skills ? { skills } : {}),
    ...(transitions.length ? { transitions } : {}), ...(takeovers.length ? { takeovers } : {}), ...(notes.length ? { handover_notes: notes } : {}),
    required_action: action, ...(reason ? { reason } : {}), ...(next ? { next } : {}),
  };
}

// The administrator's view, from the team folder. Asks GitHub for the latest kit unless offline.
async function teamStatus(root, { offline = false, latest } = {}) {
  const manifest = manifestAt(root);
  const kit = teamKit(root);
  const release = offline ? { checked: false, error: 'offline' } : await (latest ?? latestRelease)();
  const members = manifest.members.filter(item => item.state !== 'archived').map(member => {
    let zoneVersion = null;
    try { zoneVersion = zoneIdentity(zonePath(root, memberRelative(member)))?.template_version ?? null; } catch { /* unreadable zone */ }
    return { handle: member.handle, display_name: member.display_name, zone_version: zoneVersion, current: zoneVersion === manifest.template_version };
  });
  let action = 'none';
  let reason;
  let next;
  if (release.checked && compareVersions(release.version, version) > 0) {
    action = 'update_kit';
    reason = 'Kit ' + release.version + ' is available; this computer has ' + version + '.';
    next = installCommand;
  } else if (compareVersions(version, manifest.template_version) < 0) {
    action = 'update_kit';
    reason = 'The team uses kit ' + manifest.template_version + '; this computer has ' + version + '.';
    next = installCommand;
  } else if (compareVersions(version, manifest.template_version) > 0) {
    action = 'upgrade_team';
    reason = 'This computer has kit ' + version + '; the team uses ' + manifest.template_version + '.';
    next = 'ctx upgrade --team';
  } else if (!kit.ok || kit.version !== manifest.template_version) {
    action = 'upgrade_team';
    reason = 'The team copy in .ctx/kit is ' + (kit.ok ? kit.version : kit.problem) + '. Publish it again.';
    next = 'ctx upgrade --team';
  }
  const waiting = manifest.members.filter(item => awaitsTakeover(root, manifest, item));
  const open = waiting.filter(item => !item.successor);
  if (action === 'none' && open.length) {
    action = 'transition';
    reason = 'Nobody continues the work of ' + open.map(item => item.display_name).join(', ') + ' yet. Choose a person, or close the work.';
    next = 'ctx transition';
  }
  const archived = new Set(manifest.members.filter(item => item.state === 'archived').map(item => item.handle));
  return {
    view: 'team',
    team: { name: manifest.context_name, root, version: manifest.template_version, provider: manifest.storage.provider },
    kit: { ...kitSummary(root), latest: release.checked ? release.version : null, ...(release.checked ? {} : { latest_problem: release.error }) },
    members, requests: pendingRequests(root, manifest).length,
    transitions: manifest.members.filter(item => item.state !== 'archived' && item.transition).map(item => ({ from: item.handle, ...item.transition })),
    handovers: waiting.map(item => ({ from: item.handle, to: item.successor ?? null, since: item.handover.since })),
    undecided_scopes: manifest.decision_authorities.filter(item => archived.has(item.responsible)).map(item => item.scope),
    required_action: action, ...(reason ? { reason } : {}), ...(next ? { next } : {}),
  };
}

module.exports = { latestRelease, memberStatus, teamStatus, installCommand };
