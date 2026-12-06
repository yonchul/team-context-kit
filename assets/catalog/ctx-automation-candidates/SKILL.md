---
name: ctx-automation-candidates
description: 'Choose which tests to automate, at which level, and in what order, using the test pyramid, risk and maintenance cost. Use when planning automation for a feature, reviewing an automation backlog, or deciding whether a manual case is worth automating.'
---

# Choose automation candidates

1. Collect the test cases (from ctx-test-design records, the owner's list or the test management tool export) and the existing automated suites (read-only from the linked repository).
2. Score each case:
   - **Value**: business criticality, how often it runs (every build, every release), how often the area changes, past defects.
   - **Cost**: stability of the UI or API, test data needs, external dependencies, expected maintenance.
3. Push each case to the lowest reliable level of the pyramid: many unit tests, some integration and contract tests, few end-to-end tests for critical journeys. An end-to-end test for logic a unit test can prove is a cost, not a benefit.
4. Mark cases that should stay manual (exploratory, visual judgment, rarely run, unstable areas).
5. Propose an order: highest value per cost first, and what it needs (test data, mocks, environments).

## Output

```markdown
## Automation candidates: <scope>
| Case | Value | Cost | Level | Decision (automate/keep manual) | Needs |
### Order
### Stays manual (why)
```

Adapted from anthropics/knowledge-work-plugins, engineering/skills/testing-strategy (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
