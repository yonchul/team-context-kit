---
name: ctx-dev-clarify
description: 'Find the questions to settle before implementing a story: ambiguous criteria, missing rules, conflicts with decisions or code, and who answers each. Use when picking up a story, before estimating, or when something in a story feels unclear.'
---

# Clarify before building

1. Read the story, its acceptance criteria and sources (`ctx search`), recent changes in the same scope (`ctx alignment`) and, read-only, the affected code (ctx-code-verify).
2. Look for:
   - criteria that two developers could implement differently;
   - missing business rules, limits, defaults and error behaviour;
   - conflicts with a decision (DEC, ADR), another requirement or current code;
   - unstated non-functional expectations (performance, permissions, audit);
   - dependencies on other teams, data or environments.
3. Write each question so it can be answered in one line, with your proposed answer when you have one, the person who decides (manifest decision owners, the PO or BA), and whether it blocks starting.
4. Separate what you can safely assume (and will state in the pull request) from what needs an answer.

## Output

```markdown
## Questions on <story> (<handle:ID>)
| # | Question | Proposed answer | Ask | Blocks start? |
### Safe assumptions
### Conflicts found (with sources)
```

Add blocking questions to `context/OPEN-QUESTIONS.md` after the owner approves. Record a conflict between two records with the finding command instead of choosing a side.
