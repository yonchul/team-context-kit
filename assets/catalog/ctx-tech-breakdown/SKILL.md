---
name: ctx-tech-breakdown
description: 'Break a story or feature into technical tasks with estimates, dependencies, risks and a suggested order. Use when a story is refined and needs estimation or sprint planning, or when asked "how do we build this?".'
---

# Break down technical work

1. Read the story, acceptance criteria and related ADR, ARC and DEC records (`ctx search`). When a code repository is linked (`ctx workspace-path`, `repos`), read the affected code with ctx-code-verify, read-only.
2. List the parts of the system that change: UI, API, business logic, data model and migrations, integrations, configuration and feature flags, monitoring, documentation.
3. Write tasks that are independently reviewable (ideally under two days each). For each: what changes, where, done when, estimate, dependencies.
4. Add the tasks people forget: migrations and backfill, backward compatibility, feature flag and rollout, telemetry, tests at the right level, documentation and runbooks.
5. Name risks and unknowns; turn big unknowns into a time-boxed spike.
6. Propose the order: what unblocks most, what can run in parallel.

## Output

```markdown
## Breakdown: <story> (<handle:ID>)
| # | Task | Area | Done when | Estimate | Depends on |
### Risks and spikes
### Order and parallel work
### Open questions
```

Save the tasks as TASK records with `ctx new-id TASK` or a PLAN record after the owner approves. Creating tracker items is the owner's step.
