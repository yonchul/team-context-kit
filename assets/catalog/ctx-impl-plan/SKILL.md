---
name: ctx-impl-plan
description: 'Write an implementation plan for a story or change: requirements and constraints, phased steps, files, tests, alternatives, risks and rollout. Use when about to code a non-trivial change, a refactoring or an upgrade, or when a reviewer asks for the plan.'
---

# Plan the implementation

1. Read the story, acceptance criteria, related ADRs and decisions (`ctx search`) and the code to change (read-only through the linked repository, or the repository the owner works in).
2. Write the plan:
   - **Requirements and constraints**: what must hold, including non-functional and compatibility requirements, with sources.
   - **Steps in phases**: each phase leaves the system working; each step names the change and how to tell it is done.
   - **Files and components** likely to change.
   - **Tests**: what is tested at which level (unit, integration, end-to-end), including the edge cases from the story.
   - **Alternatives** considered and why not.
   - **Dependencies**: other teams, migrations, configuration, feature flags.
   - **Risks and assumptions**, and how rollout and rollback work.
3. Keep steps concrete enough that another developer or an agent could follow them.
4. Point out anything that should become an ADR (ctx-adr) or a question (ctx-dev-clarify).

## Output

```markdown
## Plan: <story> (<handle:ID>)
### Requirements and constraints
### Phase 1 ... | step | done when |
### Files
### Tests
### Alternatives
### Dependencies
### Risks, rollout and rollback
```

Save the plan as a PLAN record with `ctx new-id PLAN` when the owner wants it in the team context. Do not start editing code from this skill.

Adapted from github/awesome-copilot, skills/create-implementation-plan (MIT). Changed for team-context-kit: zone records, citations and boundaries.
