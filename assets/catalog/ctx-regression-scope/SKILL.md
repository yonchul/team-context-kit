---
name: ctx-regression-scope
description: 'Decide what to retest after a change: affected features, integrations and data, risk-ranked, with the smallest test set that gives confidence. Use when preparing a release, after a hotfix, or when a change touches shared code.'
---

# Scope regression testing

1. Read what changed: the stories, decisions and the change list (CHG records, the pull request or commit range the owner gives). Read affected code read-only when a repository is linked (`ctx workspace-path`, `repos`).
2. Find the blast radius: features using the changed code or data, integrations and contracts, reports, permissions, migrations, configuration and feature flags. Use `ctx search` for related requirements and past incidents.
3. Rank areas by risk: likelihood of breaking x impact if broken. Data loss, security and money first.
4. Choose tests per area: existing automated suites, targeted manual checks, and missing tests to add. Prefer the smallest set that proves the risky behaviour.
5. Say explicitly what is not retested and why, so the decision is visible.

## Output

```markdown
## Regression scope: <release or change>
| Area | Why affected (evidence) | Risk | Tests | Automated? |
### Not retested (and why)
### Missing tests to add
```

The release decision belongs to the owner named in the manifest; this skill informs it.

Adapted from github/awesome-copilot, skills/test-gap-audit (MIT). Changed for team-context-kit: zone records, citations and boundaries.
