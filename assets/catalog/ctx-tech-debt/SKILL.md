---
name: ctx-tech-debt
description: 'Identify, categorize and prioritize technical debt with a score and a remediation plan that runs alongside feature work. Use when reviewing tech debt, deciding what to refactor, or explaining the cost of debt to product.'
---

# Prioritize technical debt

1. Collect candidates from the owner, existing records (`ctx search` for tech debt, GAP and FND records, incidents) and, read-only, from linked code (`ctx workspace-path`, `repos`).
2. Categorize each item:
   - **Code**: duplication, unclear abstractions, magic values.
   - **Architecture**: wrong boundaries or storage, scaling limits.
   - **Tests**: missing, slow or flaky tests.
   - **Dependencies**: outdated or unmaintained libraries, known vulnerabilities.
   - **Documentation**: missing runbooks, outdated guides, knowledge in one head.
   - **Infrastructure**: manual deploys, missing monitoring or infrastructure as code.
3. Score each 1-5 on impact (how much it slows the team), risk (what happens if ignored) and effort. Priority = (impact + risk) x (6 - effort).
4. For the top items write the business case in one line: what it costs today in time, incidents or risk.
5. Plan remediation in phases that fit beside feature work (for example a share of each sprint, or tied to features touching the same code).

## Output

```markdown
## Tech debt <scope>, <date>
| Item | Category | Impact | Risk | Effort | Priority | Business case |
### Plan by phase
```

Save the register as a record after the owner approves. Do not change code in this skill.

Adapted from anthropics/knowledge-work-plugins, engineering/skills/tech-debt (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
