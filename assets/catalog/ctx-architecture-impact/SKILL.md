---
name: ctx-architecture-impact
description: 'Assess how a proposed change affects components, data, integrations, non-functional requirements and other teams, before it is built. Use when a requirement or decision changes, when estimating a large story, or when asked "what does this change break?".'
---

# Assess architecture impact

1. Read the change (PRD, story, DEC) and the current architecture: ARC and ADR records via `ctx search`, and linked code read-only (`ctx workspace-path`, `repos`).
2. Map the change to the system: components and services touched, data model and migrations, APIs and contracts (internal and external), events and queues, configuration, infrastructure.
3. Check non-functional effects: load and latency, availability, security and privacy, data retention, observability, cost.
4. Find who else is affected: other teams' services, consumers of changed APIs, reports and integrations. Use `ctx alignment` for related peer records.
5. Rate the impact (low, medium, high) and list required decisions (often an ADR), migrations and rollout steps.
6. Note what you could not verify.

## Output

```markdown
## Impact: <change> (<handle:ID>)
| Area | Affected | Impact | Evidence | Action |
### Non-functional effects
### Affected teams and consumers
### Decisions needed (ADR?)
### Not verified
```

Trace each claim to a record or a code location. Propose an ADR with ctx-adr when the change alters a significant decision.

Adapted from anthropics/knowledge-work-plugins, engineering/skills/system-design (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
