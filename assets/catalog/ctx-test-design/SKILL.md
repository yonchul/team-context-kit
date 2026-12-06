---
name: ctx-test-design
description: 'Design test cases from acceptance criteria and risks with equivalence classes, boundary values, state transitions and decision tables, and choose the test level for each. Use when preparing tests for a story, reviewing coverage before a release, or writing a test plan.'
---

# Design tests

1. Read the story, acceptance criteria, edge cases (ctx-edge-cases) and related decisions (`ctx search`). Ask about the system's test levels and tools.
2. Apply the techniques that fit:
   - **Equivalence classes**: one case per class of input that behaves the same, valid and invalid.
   - **Boundary values**: on, just below and just above each limit.
   - **Decision tables**: combinations of conditions for business rules.
   - **State transitions**: allowed and forbidden moves between states.
   - **Error guessing** from past incidents and bugs (INC and FND records).
3. Cover the main path, errors, permissions, data variations, and what must not happen.
4. Choose the lowest level that proves the behaviour reliably: unit for rules, integration for contracts and data, end-to-end only for critical user paths. Mark candidates for automation (ctx-automation-candidates).
5. Prioritize by risk: data loss, security and money first.

## Output

```markdown
## Tests: <story> (<handle:ID>)
| ID | Criterion or risk | Technique | Preconditions | Steps | Expected | Level | Priority |
### Test data
### Not covered and why
```

Save a test set as a record linked to the story after the owner approves, and run `ctx check`.

Adapted from anthropics/knowledge-work-plugins, engineering/skills/testing-strategy (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
