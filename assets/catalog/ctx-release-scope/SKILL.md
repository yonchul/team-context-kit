---
name: ctx-release-scope
description: 'Define the goal and scope of a sprint or release: must-have, should-have and stretch items, capacity, risks and definition of done. Use when planning a sprint or release, handling carry-over, or checking whether the planned scope fits.'
---

# Scope a sprint or release

1. Gather inputs: the prioritized backlog, team availability (days off, on-call, meetings), carry-over from the last period, dependencies on other teams and hard dates. Use `ctx search` for related PLAN, TASK and DEC records.
2. Write one goal sentence. If it does not fit in one sentence, the scope is unfocused: ask the owner to choose.
3. Estimate capacity and plan to 70-80% of it; interruptions always come.
4. Split items into P0 (must ship for the goal), P1 (should ship) and P2 (stretch, first to cut). Check each P0 against the goal.
5. List risks with impact and mitigation, and dependencies with an owner and a date.
6. State the definition of done the team uses (review, tests, documentation, product sign-off).

## Output

```markdown
## <Sprint or release>: <dates>
Goal: ...
### Capacity
| Person | Available days | Notes |
### Scope
| Priority | Item | Estimate | Owner | Dependencies |
Planned load: X of Y (Z%)
### Risks
| Risk | Impact | Mitigation |
### Definition of done
```

Save an agreed plan as a PLAN record with `ctx new-id PLAN` after the owner approves, run `ctx check` and show the diff.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/sprint-planning (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
