---
name: ctx-requirements-trace
description: 'Trace requirements to stories, decisions and tests and report the gaps. Use when checking coverage before a release, after a scope change, or when asked "is every requirement covered?".'
---

# Trace requirements

1. Choose the scope with the owner: a feature, release or PRD. Collect the requirements from PRD and BUS records with `ctx search`, each with `handle:ID` and revision.
2. For each requirement find:
   - the stories or work items that implement it (record links and work item keys),
   - the decisions that changed or confirmed it (DEC, ADR),
   - the test cases or automated tests that check it (from QA records or the repository, read-only),
   - its current status.
3. Report the gaps: requirements with no story, stories with no requirement (scope creep), requirements without tests, conflicts between a requirement and a later decision, and records that are superseded but still cited.
4. Use `ctx alignment` to see recent peer changes in the same scope, and report them as possible changes to the trace.

## Output

```markdown
## Trace: <scope> (as of <date>)
| Requirement | Stories | Decisions | Tests | Status | Gap |
### Gaps by type
### Questions (who answers)
```

Do not decide a conflict yourself: record it with ctx-alignment and the finding command, and name who decides it.
