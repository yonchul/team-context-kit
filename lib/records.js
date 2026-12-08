'use strict';

const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { object, walk, jsonRead, jsonWrite, zonePath } = require('./files');

const current = ['draft', 'current', 'needs_review', 'superseded', 'archived'];
const definitions = {
  SRC: ['sources', 'source', ['captured', 'superseded']],
  RES: ['research', 'research', ['planned', 'in_progress', 'complete', 'blocked', 'inconclusive']],
  BUS: ['business', 'business', current],
  ARC: ['architecture', 'architecture', current],
  ADR: ['architecture', 'adr', ['proposed', 'accepted', 'reported', 'rejected', 'superseded', 'revoked']],
  PRD: ['requirements', 'prd', ['draft', 'in_review', 'approved', 'superseded', 'withdrawn']],
  DEC: ['decisions', 'decision', ['proposed', 'accepted', 'reported', 'rejected', 'superseded', 'revoked']],
  FND: ['findings', 'finding', ['open', 'discussing', 'resolved', 'not-relevant']],
  GAP: ['findings', 'finding', ['suspected', 'confirmed', 'mitigating', 'resolved', 'accepted_risk', 'dismissed']],
  PLAN: ['plans', 'plan', ['proposed', 'approved', 'active', 'completed', 'cancelled']],
  TASK: ['delivery', 'task', ['proposed', 'todo', 'in_progress', 'blocked', 'done', 'cancelled']],
  CHG: ['delivery', 'change', ['planned', 'implemented', 'released', 'reverted']],
  RUN: ['operations', 'runbook', current],
  INC: ['operations', 'incident', current],
  PPL: ['people', 'stakeholder', current],
  MTG: ['sessions', 'meeting', ['recorded', 'unconfirmed']],
  SES: ['sessions', 'session', ['recorded', 'unconfirmed']],
};
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const idPattern = /^([A-Z]+)-(\d{8})-([0-9A-HJKMNP-TV-Z]{4}|\d{3})$/;
const idText = '[A-Z]+-\\d{8}-(?:[0-9A-HJKMNP-TV-Z]{4}|\\d{3})';
const address = new RegExp('^([a-z0-9]+(?:-[a-z0-9]+)*):(' + idText + ')$');
const revision = /^(?:[0-9a-f]{40}|[0-9a-f]{64}|wip|unknown)$/;
const sections = new Set(Object.values(definitions).map(([section]) => section));
const classes = ['parallel_work', 'incompatible_claims', 'compatible_scope_difference', 'insufficient_evidence'];
const evidence = ['verified', 'reported', 'inferred', 'hypothesis', 'unknown', 'not_applicable'];
// Lifecycle tiers order what agents read first. A retired record no longer applies; a closed one is
// finished but still describes valid history. Records under archive/ are read only on request.
const retired = new Set(['superseded', 'withdrawn', 'revoked', 'rejected', 'cancelled', 'archived', 'dismissed', 'reverted', 'not-relevant']);
const closed = new Set(['resolved', 'done', 'completed', 'released', 'complete', 'inconclusive']);
const tierOrder = { active: 0, closed: 1, retired: 2, archived: 3 };
function tier(relative, data) {
  if (relative.startsWith('archive/')) return 'archived';
  if (retired.has(data?.status)) return 'retired';
  if (closed.has(data?.status)) return 'closed';
  return 'active';
}
// A status that still describes current work. Sessions and sources are dated history whatever their status.
const holdsCurrentWork = data => tier('', data) === 'active' && !['session', 'meeting', 'source'].includes(data?.kind);

function dateValid(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return !Number.isNaN(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function dateToday() {
  return new Intl.DateTimeFormat('sv-SE').format(new Date());
}

function splitFrontMatter(text) {
  const start = text.charCodeAt(0) === 0xFEFF ? 1 : 0;
  const open = /^---(\r?\n)/.exec(text.slice(start));
  if (!open) return null;
  const contentStart = start + open[0].length;
  const end = /^---[ \t]*(?:\r?\n|$)/gm;
  end.lastIndex = contentStart;
  const close = end.exec(text);
  if (!close) throw new Error('Missing closing front matter delimiter');
  return {
    payload: text.slice(contentStart, close.index),
    body: text.slice(end.lastIndex),
    newline: open[1],
    bom: text.slice(0, start),
  };
}

function frontMatter(text) {
  const parts = splitFrontMatter(text);
  if (!parts) return null;
  let data;
  try {
    data = jsonRead(parts.payload);
  } catch (error) {
    throw new Error('Invalid JSON front matter: ' + error.message);
  }
  if (!object(data)) throw new Error('Front matter must be a JSON object');
  return { data, body: parts.body.replace(/\r\n/g, '\n') };
}

const renderRecord = (data, body) => '---\n' + jsonWrite(data) + '---\n' + body;
const isRecord = relative => sections.has(relative.split('/')[0]) || relative.startsWith('archive/');
const isProjectMarkdown = relative => {
  const parts = relative.split('/');
  return parts.length > 1 && [...sections, 'context', 'archive', 'inbox'].includes(parts[0]) &&
    parts.every(name => name && !name.startsWith('.') &&
      !/^(?:rules|skills|scripts|templates|temp|attachments|AGENTS\.md|CLAUDE\.md|START-HERE\.md)$/i.test(name)) &&
    /\.md$/i.test(relative);
};

function markdownPaths(zone) {
  return walk(zone, { skip(name, entry) {
    if (!name.includes('/') && entry.isDirectory()) {
      return !sections.has(name) && !['context', 'archive', 'inbox'].includes(name);
    }
    return name.split('/').some(part => part.startsWith('.') || /^(?:temp|rules|scripts|skills|templates|attachments)$/i.test(part));
  } }).filter(isProjectMarkdown);
}

function indexRecords(zone, onError = () => {}) {
  const result = new Map();
  for (const relative of markdownPaths(zone)) {
    if (!isRecord(relative) || /(?:^|\/)README\.md$/i.test(relative)) continue;
    try {
      const value = frontMatter(fs.readFileSync(zonePath(zone, relative), 'utf8'));
      if (!value || typeof value.data.id !== 'string') {
        onError(relative, 'id', value ? 'expected a string ID' : 'record requires front matter and an ID');
        continue;
      }
      const records = result.get(value.data.id) ?? [];
      records.push({ path: relative, ...value });
      result.set(value.data.id, records);
    } catch (error) {
      onError(relative, 'front matter', error.message);
    }
  }
  return result;
}

function newId(zone, prefix, date = dateToday()) {
  if (!Object.hasOwn(definitions, prefix) || prefix === 'GAP' || !dateValid(date)) throw new Error('Expected a record prefix and a valid YYYY-MM-DD date');
  const used = indexRecords(zone);
  return freeId(prefix, date.replaceAll('-', ''), used);
}

function freeId(prefix, stamp, used) {
  let id;
  do {
    id = prefix + '-' + stamp + '-' + Array.from(randomBytes(4), value => alphabet[value & 31]).join('');
  } while (used.has(id));
  return id;
}

function metadata(prefix, id, owner, title, date = dateToday()) {
  const [, kind, statuses] = definitions[prefix];
  return {
    schema_version: 1, id, kind, title, owner, created: date, updated: date, status: statuses[0],
    evidence_state: 'reported', source_ids: [], supersedes: [], topics: [], feature: 'unknown',
    release: 'unknown', scope: 'unknown', work_items: [],
  };
}

function withoutFences(body) {
  let fence;
  return body.split('\n').map(line => {
    const marker = /^ {0,3}(?:> ?)*(?:[-+*] +)?(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && /^\s*$/.test(marker[2])) fence = undefined;
      return '';
    }
    if (marker) {
      fence = marker[1];
      return '';
    }
    return line;
  }).join('\n');
}

function headingExists(body, anchor) {
  const wanted = anchor.toLowerCase();
  let previousLine = '';
  const counts = new Map();
  for (const line of withoutFences(body.replace(/\r\n/g, '\n')).split('\n')) {
    const atx = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    const heading = atx?.[1] ?? (/^ {0,3}(?:=+|-{2,})\s*$/.test(line) ? previousLine : '');
    if (heading) {
      const slug = heading.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').trim().replace(/\s/g, '-');
      const count = counts.get(slug) ?? 0;
      if (heading.toLowerCase() === wanted || (count ? slug + '-' + count : slug) === wanted) return true;
      counts.set(slug, count + 1);
    }
    previousLine = line.trim();
  }
  return false;
}

module.exports = {
  definitions, sections, classes, evidence, address, revision, idPattern, idText, dateValid,
  dateToday, frontMatter, splitFrontMatter, renderRecord, isRecord, isProjectMarkdown, markdownPaths, indexRecords,
  newId, freeId, metadata, withoutFences, headingExists, retired, closed, holdsCurrentWork, tier, tierOrder,
};
