---
name: ctx-roadmap-review
description: 'Build or update a roadmap (Now / Next / Later or quarterly themes) and check it for dependencies, capacity and risks. Use when adding an initiative, reprioritizing after new information, handling a slipped dependency, or preparing a roadmap review.'
---

# Review a roadmap

1. Collect the current roadmap from the owner or PLAN and PRD records (`ctx search`), plus recent decisions and changes (`ctx alignment`).
2. Determine the operation: add an initiative (what moves to make room?), reprioritize, shift dates, or build from scratch.
3. Place items in a view the team uses:
   - **Now**: committed, high confidence in scope and timing.
   - **Next**: planned, scope known, timing less certain.
   - **Later**: direction and bets, flexible scope and timing.
   Or quarterly themes, or goals with key results.
4. Check each item for dependencies (technical, other teams, vendors, research needed, sequence), capacity and hard dates. Flag items in Now that depend on unfinished work.
5. Write what changed since the last version and why, citing the decision or evidence.

## Output

```markdown
## Roadmap <date>
### Now | Next | Later
| Item | Goal | Status | Dependencies | Confidence |
### Changes since <previous date> (with sources)
### Risks and dependencies
### Decisions needed
```

The roadmap belongs to its decision owner (manifest). Save an approved version as a PLAN record and the reasons for changes as DEC records with ctx-decision.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/roadmap-update (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
