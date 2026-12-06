---
name: ctx-code-verify
description: 'Check, read-only, whether a story, requirement or decision matches what the code actually does, with file and line citations. Use when asked "does the system already do this?", "is this assumption true?", or before refining or estimating a story that depends on existing behaviour.'
---

# Verify against the code

Read-only. Never edit, build, run migrations or call services in a linked repository.

1. Find the code. `ctx workspace-path` shows the map with `repos`, the repositories linked on this computer. If none is linked, ask the owner for the local folder and suggest `ctx repo add PATH`, which opens it read-only in the workspace. Use only repositories the owner may read.
2. Record what you are checking: the repository folder, the branch and the commit (`git -C <repo> rev-parse HEAD`). Results hold only for that commit.
3. List the claims to check, one per line, from the story, PRD or decision ("export supports XLSX", "only admins can delete").
4. For each claim, search names, routes, messages, configuration and tests. Follow the path from the entry point (UI, API route, job) to the rule. Read tests: they often state the intended behaviour.
5. Classify each claim:
   - **Confirmed**: code implements it; cite `path:line` at the commit.
   - **Contradicted**: code does something else; quote the line and describe the difference.
   - **Partial**: implemented for some cases only; say which.
   - **Not found**: say where you looked. One search is not proof of absence: check routes, configuration, feature flags and tests before saying so.
6. Note feature flags, configuration and environment differences that could change the answer.

## Output

```markdown
## Code check: <item> against <repo> @ <commit>
| Claim | Result | Evidence (path:line) | Note |
### Questions for engineers
```

Quote at most a few lines of code; link the rest by path and line. Do not copy secrets, credentials or personal data. Save a lasting result as an SRC record with `source_type: code`, the commit as `source_version` and file and symbol as `source_locator`, after the owner approves.
