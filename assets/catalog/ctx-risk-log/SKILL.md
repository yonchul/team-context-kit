---
name: ctx-risk-log
description: 'Keep a register of delivery risks, blockers and dependencies with likelihood, impact, owner, response and review date. Use when planning a sprint or release, when something threatens a date, when waiting on another team, or when asked "what could stop us?".'
---

# Keep a risk log

1. Choose the scope: a sprint, release or feature. Find the existing register and related plans, findings, incidents and open questions with `ctx search`, and recent peer changes with `ctx alignment`. Update the existing register instead of starting another.
2. Separate the kinds:
   - **Risk**: may happen. Write "There is a risk that <event> because <cause>; then <effect>".
   - **Blocker**: already stops work. Name what it stops and since when.
   - **Dependency**: something another team or vendor must deliver. Name who, what and by when.
3. Rate likelihood and impact of each risk as low, medium or high, with the evidence. Without evidence, mark the rating as a guess.
4. Give each item a ROAM status: Resolved, Owned (who does what next), Accepted (why, and who accepted it) or Mitigated (what was done). Only the responsible person accepts a risk; check the decision owners in the manifest.
5. Set a trigger that shows the risk is becoming real, and the next review date.
6. Put first what threatens the goal soonest, and turn each request for help into a specific ask: what, from whom, by when.

## Output

```markdown
## Risk log: <scope>, <date>
| # | Kind | Description | Likelihood | Impact | ROAM | Owner | Next step | Trigger | Review |
### Asks
| What | From whom | By when |
### Changed since <previous date>
```

Describe situations, not people's performance: teammates can read this zone. After the owner approves, save the register as a PLAN record with `ctx new-id PLAN` or update the existing one with ctx-update, run `ctx check` and show the diff. Use ctx-stakeholder-update to escalate.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/stakeholder-update (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
