---
name: ctx-sprint-readiness
description: 'Check whether stories are ready for development against a definition of ready: clear acceptance criteria, answered blocking questions, dependencies, design and estimates. Use when preparing sprint planning or refinement, or when asked "can we take this into the sprint?".'
---

# Check sprint readiness

1. Take the candidate stories from the owner or a pasted tracker list, and find their PRD, design and decision records with `ctx search`.
2. Check each story against the team's definition of ready. If the team has none, use:
   - user, need and benefit are stated;
   - acceptance criteria are testable (Given/When/Then), including errors;
   - no open question that blocks the start (`context/OPEN-QUESTIONS.md`, peers' findings);
   - dependencies on other stories, teams or systems are known and scheduled;
   - design is ready or not needed; edge cases are listed;
   - engineers estimated it and it fits one sprint;
   - test approach is known (QA agreed).
3. Use `ctx alignment` to catch recent peer changes that affect a story (a changed requirement or decision since refinement).
4. For each story say Ready, Ready with risks, or Not ready, with the missing items and who can close them.

## Output

```markdown
## Readiness: <sprint>
| Story | Status | Missing | Who closes it | By when |
### Changes since refinement (from alignment)
### Suggested order for refinement
```

You only report. Moving stories or changing the plan is the team's decision.
