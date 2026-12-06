---
name: ctx-bug-report
description: 'Turn an observed problem into a reproducible bug report: environment, minimal steps, expected vs actual, evidence and severity, without guessing the cause. Use when you find a defect, when a report is vague or intermittent, or before handing a bug to engineers.'
---

# Write a reproducible bug report

1. Record the observed failure: exact error, wrong output, time, screen or route, smallest known input. Label second-hand reports as unverified.
2. Record the environment you can actually see: application version or commit, environment (local, test, staging, production), browser or device, account role, feature flags, test data.
3. Write expected and actual as two observable statements. Put no suspected cause in either. Cite the requirement or acceptance criterion that defines "expected" (`handle:ID`).
4. Reduce the steps: remove what is not needed until the failure is the smallest that still happens.
5. Repeat it at least twice where safe. If it is intermittent, give the frequency instead of calling it reliable.
6. Attach evidence: screenshots, logs without secrets or personal data, request IDs.
7. Set severity (impact) and priority (urgency) separately, with a reason.

## Output

```markdown
## Bug: <short title>
- Environment and version:
- Expected (source):
- Actual:
- Steps:
- Test data:
- Reproduced: yes / no / intermittent (x of y)
- Evidence:
- Severity and priority (why):
- Unknowns:
```

Stop at a verified reproduction: diagnosis and fixing are separate work. Never change production data to reproduce a bug. The owner files the report in the tracker; save it as a FND or GAP record only when the team tracks defects in the context.

Adapted from github/awesome-copilot, skills/bug-reproduction-brief (itself adapted from skyestrela/ai-agent-skill-preview, MIT) (MIT). Changed for team-context-kit: zone records, citations and boundaries.
