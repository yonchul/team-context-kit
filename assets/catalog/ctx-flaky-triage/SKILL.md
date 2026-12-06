---
name: ctx-flaky-triage
description: 'Investigate a flaky automated test: measure the failure rate, classify the cause (timing, shared state, order, environment, product bug) and propose a fix, before changing anything. Use when a test fails intermittently or a suite is unreliable.'
---

# Triage a flaky test

1. Collect evidence: the test, recent runs and failures from CI (the owner pastes logs or links), the commit, environment and run order. Read the test code read-only.
2. Measure before changing: how often it fails in N runs (for example 20). Without a baseline you cannot tell a fix from luck; a test failing 1 in 10 needs about 30 clean runs after a fix to be believable.
3. Classify the likely cause:
   - **Timing**: fixed waits, missing waits for a request or render, animations, debounce or polling.
   - **Shared state**: data left by other tests, global configuration, caches, test order.
   - **Environment**: slow or shared services, time zones, resources, parallel runs.
   - **Selectors**: unstable or duplicated elements.
   - **Product bug**: a real race condition in the application; report it with ctx-bug-report.
4. Propose the fix for the cause: replace each fixed wait with the condition it stood for (a request alias, an assertion on the resulting state, a controlled clock); isolate data; remove order dependence.
5. Verify plan: run the test alone as often as the baseline, then the full suite once to catch order effects.

## Output

```markdown
## Flaky test: <name>
- Failure rate: x of y runs (baseline)
- Cause class and evidence:
- Proposed fix:
- Verification plan:
- Product bug? (link)
```

Quarantining a test is a team decision; say what coverage is lost while it is quarantined.

Adapted from github/awesome-copilot, skills/cypress-flake-fixer (MIT). Changed for team-context-kit: zone records, citations and boundaries.
