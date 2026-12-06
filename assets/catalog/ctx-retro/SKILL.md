---
name: ctx-retro
description: 'Prepare or summarize a team retrospective: follow-up on past actions, what went well and what did not, patterns, and one to three improvements with an owner and a date. Use when preparing a retro, turning retro notes into actions, or checking whether earlier actions were done.'
---

# Run and record a retrospective

1. Agree on the period and the goal the team had. Find the previous retro and its actions (`ctx search`), and say which were done, which were not and why. Start the retro with them: actions nobody follows up make people stop contributing.
2. Gather facts from saved records in the period: decisions, changed requirements, findings, incidents, late questions (`ctx alignment`, `ctx search`). Cite `handle:ID`. Add the notes the owner supplies.
3. Group the input into went well, did not go well, and unclear. Merge duplicates and keep the team's meaning.
4. Look for patterns and causes in the process, not in people. Ask "what made this likely?" until the answer is something the team can change. Mark a cause nobody confirmed as a hypothesis.
5. Propose one to three improvements. Each needs an owner who agreed, a date and a way to see that it worked. Put the rest in a later list.

## Output

```markdown
## Retro: <period>, goal: <goal>
### Previous actions
| Action | Owner | Done? | Note |
### Went well
### Did not go well
### Patterns and causes
### Actions (1-3)
| Action | Owner | By when | How we will see it worked |
### Later
```

Teammates can read this zone. Leave out who said what, opinions about individuals and anything shared in confidence; record only what the team agreed to publish. After the owner approves, save the summary as an MTG record with `ctx new-id MTG`, run `ctx check` and show the diff.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/stakeholder-update (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
