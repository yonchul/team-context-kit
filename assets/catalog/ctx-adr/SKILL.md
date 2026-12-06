---
name: ctx-adr
description: 'Write an architecture decision record: context, options with trade-offs, the decision, consequences and review conditions, as an ADR in your zone. Use when choosing between technologies or designs, documenting a decision already taken, or reviewing a design proposal.'
---

# Write an architecture decision record

1. Ask for the decision, constraints (dates, load, budget, team skills, compliance) and who decides it (the manifest's decision owners). Search for prior ADR, ARC and DEC records with `ctx search`; a new ADR may supersede one.
2. Describe the context: the problem, the forces, the requirements including non-functional ones.
3. Compare at least two real options, including "keep things as they are" when relevant. For each: complexity, cost, scalability, operability, security, team familiarity, time to deliver; pros and cons.
4. State the decision and the reasoning that links it to the context.
5. Write consequences: what gets easier, what gets harder, new risks and technical debt, and what to revisit and when (review conditions).
6. Add implementation notes: migration, rollout, monitoring and how to tell it works.

Create the record from `templates/` with `ctx new-id ADR`. Use status `proposed` until the decision owner accepts it at the canonical source; record the acceptance with ctx-decision (who, when, where). Link superseded ADRs and set their status. Run `ctx check` and show the diff before any commit.

## Options table

```markdown
| Dimension | Option A | Option B |
| Complexity | | |
| Cost | | |
| Scalability | | |
| Operability | | |
| Security | | |
| Team familiarity | | |
```

Adapted from anthropics/knowledge-work-plugins, engineering/skills/architecture (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
Adapted from github/awesome-copilot, skills/create-architectural-decision-record (MIT). Changed for team-context-kit: zone records, citations and boundaries.
