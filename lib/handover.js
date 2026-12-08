'use strict';

const fs = require('node:fs');
const { zonePath, optionalRead, jsonRead, object, walk } = require('./files');
const { memberAt, memberRelative } = require('./model');
const { address, dateToday, sections } = require('./records');

// A transition links two members while both keep working in their own folders. ctx offboard then names the
// successor, and the successor's own assistant copies the records (lib/takeover.js). The manifest holds:
//   member.transition       { to, kind: permanent | temporary, started, delegated: [scope] } while both work
//   member.last_transition  { to, started, ended } after a temporary one, so the returning member can catch up
//   member.successor and member.handover { since, files } on an archived member whose work goes on
// The successor's .ctx-zone.json lists under taken_over whose records it already holds.

const contextNotes = file => file.startsWith('context/') && !['context/INDEX.md', 'context/peers-seen.json'].includes(file);

// The files a successor receives: records, inbox, notes on the current state and the owner's own skills.
function handoverFiles(zone) {
  const top = new Set([...sections, 'archive', 'inbox', 'context', 'my-skills']);
  return walk(zone, { skip(name, entry) {
    const parts = name.split('/');
    return parts.some(part => part.startsWith('.') || part === 'temp') || (parts.length === 1 && !(entry.isDirectory() && top.has(name)));
  } }).filter(file => file.startsWith('context/') ? contextNotes(file)
    : !/^[^/]+\/README\.md$/.test(file) && file !== 'sources/attachments/README.md');
}

function takenOver(root, manifest, member) {
  if (!manifest.members.some(item => item.handle === member.successor)) return false;
  // An interrupted offboard may have moved the successor's folder before the manifest says so.
  return ['members/', 'archive/'].some(container => {
    try {
      const identity = jsonRead(optionalRead(zonePath(root, container + member.successor + '/.ctx-zone.json')) ?? '{}');
      return object(identity.taken_over) && Object.hasOwn(identity.taken_over, member.handle);
    } catch {
      return false;
    }
  });
}

// An archived member whose work goes on and whose records nobody holds yet. They still count as current.
const awaitsTakeover = (root, manifest, member) => member.state === 'archived' && object(member.handover) && !takenOver(root, manifest, member);

// The people whose records this member should take over now. All files must have arrived first.
function pendingTakeovers(root, manifest, handle) {
  return manifest.members.filter(item => item.successor === handle && awaitsTakeover(root, manifest, item)).map(member => {
    let present = 0;
    try { present = handoverFiles(zonePath(root, memberRelative(member))).length; } catch { /* not on this computer yet */ }
    const expected = Number.isInteger(member.handover.files) ? member.handover.files : 1;
    const ready = present >= expected && fs.existsSync(zonePath(root, memberRelative(member) + '/.ctx-zone.json'));
    return { from: member.handle, display_name: member.display_name, zone: zonePath(root, memberRelative(member)), ready,
      ...(ready ? {} : { reason: 'OneDrive has delivered ' + present + ' of ' + expected + ' files from ' + member.display_name + '. Wait until it shows Up to date.' }) };
  });
}

// Decisions that someone accepted while responsible stay valid after the topic passes to another person.
function noteFormer(route, handle, until, from) {
  route.former = [...(Array.isArray(route.former) ? route.former : []), { handle, ...(from ? { from } : {}), until }];
}

function setResponsible(route, handle, date = dateToday()) {
  if (route.responsible === handle) return;
  noteFormer(route, route.responsible, date);
  route.responsible = handle;
  if (route.delegates) setDelegates(route, route.delegates.filter(item => item !== handle));
}

function setDelegates(route, delegates) {
  if (delegates.length) route.delegates = delegates;
  else delete route.delegates;
}

function dropDelegate(route, handle, date, from) {
  if (!route.delegates?.includes(handle)) return;
  noteFormer(route, handle, date, from);
  setDelegates(route, route.delegates.filter(item => item !== handle));
}

const scopesOf = (manifest, handle) => manifest.decision_authorities.filter(item => item.responsible === handle).map(item => item.scope);

// Remove the link and the decision rights it granted.
function closeTransition(manifest, member, date) {
  const { transition } = member;
  for (const route of manifest.decision_authorities) {
    if (transition.delegated?.includes(route.scope)) dropDelegate(route, transition.to, date, transition.started);
  }
  delete member.transition;
}

function planTransition(root, manifest, { from, to, kind = 'permanent', decide = false, date = dateToday() }) {
  const next = structuredClone(manifest);
  const member = memberAt(next, from);
  const successor = memberAt(next, to);
  if (member === successor || successor.state === 'archived') throw new Error('Choose a different active person to take over');
  if (!['permanent', 'temporary'].includes(kind)) throw new Error('A transition is permanent or temporary');
  if (member.state === 'archived') {
    if (kind === 'temporary') throw new Error(member.display_name + ' has left the team, so the transition can only be permanent');
    if (takenOver(root, manifest, member)) throw new Error(memberAt(manifest, member.successor).display_name + ' already took over from ' + member.display_name);
    const zone = zonePath(root, memberRelative(member));
    if (!fs.existsSync(zonePath(zone, '.ctx-zone.json'))) throw new Error('The archived folder is missing or uses an earlier format: ' + zone);
    assignHandover(next, member, successor, { files: handoverFiles(zone).length, since: member.handover?.since ?? date, date });
    return { next, member, successor, scopes: scopesOf(manifest, from), archived: true };
  }
  if (successor.transition?.to === from) throw new Error(successor.display_name + ' already hands over to ' + member.display_name + '. End that transition first.');
  if (member.transition) closeTransition(next, member, date);
  delete member.last_transition;
  const scopes = scopesOf(next, from);
  const delegated = [];
  if (decide) {
    for (const route of next.decision_authorities) {
      if (route.responsible !== from || route.delegates?.includes(to)) continue;
      route.delegates = [...(route.delegates ?? []), to];
      delegated.push(route.scope);
    }
  }
  member.transition = { to, kind, started: date, ...(delegated.length ? { delegated } : {}) };
  return { next, member, successor, scopes, delegated, archived: false };
}

// End a link without anyone leaving, or close the work of an archived member that nobody continues.
function planEndTransition(root, manifest, { from, date = dateToday() }) {
  const next = structuredClone(manifest);
  const member = memberAt(next, from);
  if (member.state === 'archived') {
    if (!awaitsTakeover(root, manifest, member)) throw new Error(member.display_name + ' has no open handover');
    delete member.handover;
    delete member.successor;
    return { next, member, closed: true };
  }
  if (!member.transition) throw new Error(member.display_name + ' has no transition. Start one with ctx transition.');
  const { to, kind, started, delegated = [] } = member.transition;
  closeTransition(next, member, date);
  if (kind === 'temporary') member.last_transition = { to, started, ended: date };
  return { next, member, successor: memberAt(next, to), kind, delegated, closed: false };
}

// Name who continues the work of an archived member and pass the decisions on.
function assignHandover(manifest, member, successor, { files, since, date = dateToday() }) {
  member.handover = { since, files };
  delete member.successor;
  if (!successor) return;
  member.successor = successor.handle;
  for (const route of manifest.decision_authorities) if (route.responsible === member.handle) setResponsible(route, successor.handle, date);
}

const daysSince = date => Math.floor((Date.parse(dateToday()) - Date.parse(date)) / 86400000);

// What a member's assistant should know about transitions. The returning member sees the note for 30 days.
function memberTransitions(root, manifest, member) {
  const name = handle => manifest.members.find(item => item.handle === handle)?.display_name ?? handle;
  const list = [];
  if (object(member.transition)) {
    const { to, kind, started } = member.transition;
    list.push({ as: 'handing_over', with: to, display_name: name(to), kind, started });
  }
  for (const item of manifest.members) {
    if (item.state === 'archived' || item.transition?.to !== member.handle) continue;
    list.push({ as: 'taking_over', with: item.handle, display_name: item.display_name, kind: item.transition.kind, started: item.transition.started,
      zone: zonePath(root, memberRelative(item)), decides: item.transition.delegated ?? [] });
  }
  if (object(member.last_transition) && daysSince(member.last_transition.ended) <= 30) {
    const { to, started, ended } = member.last_transition;
    list.push({ as: 'returned', with: to, display_name: name(to), started, ended });
  }
  return list;
}

// Earlier addresses of a record that came from another member, oldest first.
const formerAddresses = data => Array.isArray(data?.taken_over_from) ? data.taken_over_from.filter(ref => typeof ref === 'string' && address.test(ref)) : [];

module.exports = {
  handoverFiles, takenOver, awaitsTakeover, pendingTakeovers, setResponsible, dropDelegate, scopesOf, closeTransition,
  planTransition, planEndTransition, assignHandover, memberTransitions, formerAddresses,
};
