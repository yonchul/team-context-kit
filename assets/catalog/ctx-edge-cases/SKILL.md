---
name: ctx-edge-cases
description: 'Find edge cases and unhappy paths a story, requirement or change has not covered yet. Use when refining a story, designing tests, reviewing acceptance criteria, or when asked "what could go wrong here?".'
---

# Find edge cases

Use on a story, PRD, acceptance criteria, a flow or a planned change.

1. Read the item and its sources through `ctx search`; note the revision. List the actors, data, states and integrations it touches.
2. Walk each category and keep only cases that apply to this item:
   - **Input and limits**: empty, minimum, maximum, just over the limit, wrong format, very long text, special characters, other languages and scripts, duplicates.
   - **State**: first use, nothing to show, partially completed, cancelled, expired, already done, deleted or archived data.
   - **Errors**: validation, timeouts, a dependent service down, partial failure, retry and idempotency (doing the same action twice).
   - **Permissions**: user without the right, another tenant's or team's data, a changed role during the session.
   - **Concurrency**: two people editing the same item, the same action from two devices, ordering of events.
   - **Time**: time zones, daylight saving, end of month and year, dates in the past or far future, long-running sessions.
   - **Volume**: one item vs thousands, pagination, slow connections, large files.
   - **Data life cycle**: migration of existing data, rollback, audit trail, retention and deletion.
   - **Integrations**: contract changes, missing or extra fields, versions, rate limits.
   - **Accessibility and localisation** when there is a user interface.
3. For each case write the condition and the expected behaviour. When nobody has decided the expected behaviour, make it an open question with who should answer.
4. Rank by risk: data loss, security or money first, then common paths, then rare cosmetic cases.

## Output

```markdown
## Edge cases: <item> (<handle:ID> at <revision>)
| # | Category | Condition | Expected behaviour or question | Risk |
### Proposed acceptance criteria (Given/When/Then)
### Open questions (who answers)
```

Propose the new acceptance criteria to the owner. Write them into the record only after approval, then run `ctx check`.
