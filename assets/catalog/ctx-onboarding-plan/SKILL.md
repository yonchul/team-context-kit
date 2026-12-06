---
name: ctx-onboarding-plan
description: 'Prepare an onboarding plan for a new teammate: what to read, whom to meet, first tasks and checkpoints, built from the team context. Use when someone joins the team or changes role.'
---

# Plan onboarding

1. Ask for the newcomer's role, start date, experience and the areas they will work on.
2. Build a reading list from the team context, most useful first: TEAM.md and the manifest's glossary and decision owners; the PROJECT and STATE notes of the relevant zones; current PRD, ADR and DEC records in their area (`ctx search`); open questions and findings they will meet.
3. List people to meet: decision owners for their scopes and teammates whose zones they will read, with one line on why.
4. Choose first tasks that are small, real and reviewable, with a buddy.
5. Set checkpoints for day 1, week 1, week 2 and day 30, each with a concrete outcome ("ran ctx join and opened the workspace", "refined one story with ctx-story-refine").
6. Include the kit setup: ctx join, the first session prompt, how skills for their role work (`ctx skills`), and how to make their own skills (ctx-skill-author).

## Output

```markdown
## Onboarding: <name>, <role>, from <date>
### Reading (in order)
### People
### First tasks
### Checkpoints
```

Do not store personal data beyond the name and role. Save the plan as a PLAN record if the owner wants to track it.
