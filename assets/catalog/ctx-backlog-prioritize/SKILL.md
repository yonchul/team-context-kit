---
name: ctx-backlog-prioritize
description: 'Prioritize a backlog with an explicit framework (RICE, ICE, MoSCoW or value vs effort) and a written rationale. Use when ordering a backlog, choosing what goes into the next sprint or release, or explaining why one item comes before another.'
---

# Prioritize a backlog

1. Collect the items: from the owner, a pasted tracker export, or PRD and TASK records found with `ctx search`. Note the goal the order should serve (release goal, OKR, customer commitment).
2. Pick one framework with the owner:
   - **RICE**: Reach (users per period) x Impact (3 massive, 2 high, 1 medium, 0.5 low, 0.25 minimal) x Confidence (100/80/50%) / Effort (person-months).
   - **ICE**: Impact x Confidence x Ease, each 1-10, for quick comparisons.
   - **MoSCoW**: Must, Should, Could, Won't (this time), for fixed scope and dates.
   - **Value vs effort**: quick wins first, plan big bets, drop money pits.
3. Score each item and show the inputs. Mark guesses as guesses and lower their confidence.
4. Check dependencies and hard dates: an item that blocks others or has a contractual date may move up regardless of score. Say so explicitly.
5. Present the order, the top items' rationale in one line each, and what was deliberately left out.

## Output

```markdown
## Priorities: <backlog> for <goal> (framework: <name>)
| Rank | Item | Inputs | Score | Dependencies | Rationale |
### Left out and why
### Assumptions to confirm
```

The decision belongs to the product owner or the decision owner in the manifest. Record an agreed order as a DEC with ctx-decision.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/roadmap-update (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
