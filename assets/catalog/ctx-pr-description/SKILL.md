---
name: ctx-pr-description
description: 'Write a pull request description that links the change to its story, decisions and tests: why, what changed, how it was verified, risks and rollout. Use when opening or updating a pull request.'
---

# Write a pull request description

1. Read the diff and commits in the repository the owner works in, and the story, acceptance criteria and decisions behind them (`ctx search`).
2. Write:
   - **Why**: the problem and the story or work item, with links. Cite decisions by ID.
   - **What changed**: grouped by behaviour, not by file. Call out migrations, configuration, feature flags and API changes.
   - **How it was verified**: tests added or changed, manual checks, which acceptance criteria they cover. Be honest about what was not verified.
   - **Risks and rollout**: compatibility, data changes, monitoring, how to roll back.
   - **Assumptions**: decisions made during implementation that reviewers or the PO should confirm.
   - **Screenshots or examples** when behaviour is visible.
3. Keep it short enough to read in two minutes. Remove internal discussion and personal data.

## Output

```markdown
## Why
## What changed
## How it was verified
| Acceptance criterion | Covered by |
## Risks and rollout
## Assumptions to confirm
```

Assumptions that change behaviour belong in the team context too: propose a DEC with ctx-decision or a question for the PO.
