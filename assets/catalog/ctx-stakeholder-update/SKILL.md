---
name: ctx-stakeholder-update
description: 'Write a status update for a given audience: executives, the engineering team, partner teams or customers, with green/yellow/red status, risks and asks. Use when writing a weekly or monthly status, a launch note, or escalating a risk or blocker.'
---

# Write a stakeholder update

1. Ask for the type (weekly, monthly, launch, escalation) and the audience. Each audience needs a different level:
   - **Executives**: outcomes, status, decisions needed; a few lines.
   - **Engineering team**: technical detail, blockers, decisions and their reasons.
   - **Partner teams**: shared goals, dependencies, dates.
   - **Customers**: benefits and dates, no internal names or jargon.
2. Build the content from records, not memory: `ctx search` and `ctx alignment` for recent decisions, changes, findings and open questions in the scope. Cite `handle:ID` for each claim in internal versions.
3. Set the status honestly: Green (on track), Yellow (at risk, with a plan), Red (off track, needs help). Say what would change it.
4. Describe each risk with ROAM: Resolved, Owned (who, plan), Accepted (why), Mitigated (what was done).
5. End with explicit asks: the decision or help needed, from whom, by when.

## Output

```markdown
## <Project> update, <date> - Status: Green | Yellow | Red
**Summary:** two sentences.
### Progress
### Risks and blockers (ROAM)
### Decisions needed
| Decision | Who | By when |
### Next
```

Do not include personal data or material the audience may not see (rules/ACCESS.md). The owner sends the update; you only draft it.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/stakeholder-update (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
