# Skills by role

Skills are instructions the assistant loads when a request matches their description. Every member gets the core skills. Each role a member has in the team manifest adds the skills for that role. Members can add more kit skills on their own and write their own skills, without the administrator.

## How skills reach a member

1. The administrator picks each member's roles from a list in `ctx onboard` (or `ctx init`, or a member's `ctx join --request`). Several roles are fine. **Other** takes any text; such a role gets the core skills only.
2. `ctx onboard` writes the core skills and the skills of those roles into the member's zone, in every assistant folder: `.github/skills`, `.agents/skills`, `.claude/skills` and `.cursor/skills`.
3. To change roles later, the administrator runs `ctx team` and picks **Change a member's roles and skills**, or `ctx team --handle anna --role "Business Analyst" --role QA`. It shows which skills are added and removed.
4. At the start of the member's next session, the assistant runs `ctx status --json`, which reports `upgrade` because the skills changed. With the owner's approval the assistant runs `ctx upgrade --yes --commit`: new skills are added, skills of a removed role are deleted, and the change is saved as its own commit. Nobody else has to do anything.

A role matches by its label or one of its other names in any letter case, so roles typed before this version, such as "BA", "Business Analyst" or "QA", get their skills with the next upgrade. The roles list lives in [`assets/roles.json`](../assets/roles.json).

## Roles

| Role | Also matches | Skills |
| --- | --- | --- |
| Business Analyst | BA, Analyst, Бізнес-аналітик, Бізнес аналітик, Аналітик, БА | `ctx-story-refine`, `ctx-edge-cases`, `ctx-code-verify`, `ctx-process-flow`, `ctx-requirements-trace`, `ctx-discovery-synthesis` |
| Product Owner | PO, Продакт оунер, Власник продукту, ПО | `ctx-story-refine`, `ctx-edge-cases`, `ctx-backlog-prioritize`, `ctx-release-scope`, `ctx-stakeholder-update`, `ctx-success-metrics`, `ctx-roadmap-review` |
| Product Manager | PM, Продакт менеджер, Продакт-менеджер, ПМ | `ctx-product-brief`, `ctx-discovery-synthesis`, `ctx-success-metrics`, `ctx-roadmap-review`, `ctx-backlog-prioritize`, `ctx-stakeholder-update` |
| Designer | UX, UI, UX/UI, UI/UX, UX Designer, UI Designer, Product Designer, Дизайнер | `ctx-design-brief`, `ctx-ux-review`, `ctx-design-handoff`, `ctx-ux-copy`, `ctx-edge-cases`, `ctx-discovery-synthesis` |
| Team Lead | TL, Teamlead, Тімлід, Тім лід | `ctx-sprint-readiness`, `ctx-team-digest`, `ctx-onboarding-plan`, `ctx-release-scope`, `ctx-stakeholder-update`, `ctx-story-refine`, `ctx-tech-breakdown`, `ctx-tech-debt`, `ctx-retro`, `ctx-risk-log` |
| Tech Lead | Techlead, Technical Lead, Техлід, Тех лід | `ctx-tech-breakdown`, `ctx-code-verify`, `ctx-adr`, `ctx-tech-debt`, `ctx-impl-plan`, `ctx-architecture-impact`, `ctx-nfr-check`, `ctx-code-review` |
| Architect | Solution Architect, Software Architect, Solutions Architect, Архітектор | `ctx-adr`, `ctx-architecture-impact`, `ctx-nfr-check`, `ctx-c4-diagram`, `ctx-code-verify`, `ctx-tech-debt` |
| Engineer | Developer, Dev, Software Engineer, Software Developer, Frontend, Backend, Fullstack, Full-stack, Mobile, Frontend Developer, Backend Developer, Розробник, Інженер, Девелопер | `ctx-dev-clarify`, `ctx-impl-plan`, `ctx-pr-description`, `ctx-code-verify`, `ctx-edge-cases`, `ctx-bug-report`, `ctx-tech-breakdown`, `ctx-code-review` |
| QA | QA Engineer, Manual QA, Tester, Test Engineer, Тестувальник, КУА | `ctx-test-design`, `ctx-edge-cases`, `ctx-bug-report`, `ctx-regression-scope`, `ctx-code-verify`, `ctx-requirements-trace`, `ctx-coverage-map` |
| QA Automation | AQA, Automation QA, QA Automation Engineer, Test Automation Engineer, SDET, КУА автомейшн | `ctx-automation-candidates`, `ctx-case-to-spec`, `ctx-flaky-triage`, `ctx-coverage-map`, `ctx-test-design`, `ctx-bug-report`, `ctx-regression-scope` |

## Role skills

| Skill | What it does | Roles |
| --- | --- | --- |
| `ctx-adr` | Write an architecture decision record: context, options with trade-offs, the decision, consequences and review conditions, as an ADR in your zone | Tech Lead, Architect |
| `ctx-architecture-impact` | Assess how a proposed change affects components, data, integrations, non-functional requirements and other teams, before it is built | Tech Lead, Architect |
| `ctx-automation-candidates` | Choose which tests to automate, at which level, and in what order, using the test pyramid, risk and maintenance cost | QA Automation |
| `ctx-backlog-prioritize` | Prioritize a backlog with an explicit framework (RICE, ICE, MoSCoW or value vs effort) and a written rationale | Product Owner, Product Manager |
| `ctx-bug-report` | Turn an observed problem into a reproducible bug report: environment, minimal steps, expected vs actual, evidence and severity, without guessing the cause | Engineer, QA, QA Automation |
| `ctx-c4-diagram` | Draw C4 architecture diagrams (system context, containers, components) in Mermaid from records and, read-only, from code | Architect |
| `ctx-case-to-spec` | Turn a manual test case into an automated test skeleton in the framework the team uses, with clear arrange/act/assert steps, stable selectors and no fixed waits | QA Automation |
| `ctx-code-review` | Review a code change against its story and decisions, and for correctness, security, performance and maintainability, with file and line evidence | Tech Lead, Engineer |
| `ctx-code-verify` | Check, read-only, whether a story, requirement or decision matches what the code actually does, with file and line citations | Business Analyst, Tech Lead, Architect, Engineer, QA |
| `ctx-coverage-map` | Map acceptance criteria and risks to automated tests and report what is untested, weakly tested or stale, with file and line evidence | QA, QA Automation |
| `ctx-design-brief` | Turn a story or PRD into a design brief: users, goals, scenarios, content, constraints, states to design and open questions | Designer |
| `ctx-design-handoff` | Write a developer handoff spec from a design: layout, tokens, components, states, interactions, responsive behaviour, edge cases and accessibility | Designer |
| `ctx-dev-clarify` | Find the questions to settle before implementing a story: ambiguous criteria, missing rules, conflicts with decisions or code, and who answers each | Engineer |
| `ctx-discovery-synthesis` | Synthesize interviews, surveys, support tickets or feedback into themes, insights and opportunities, each with evidence and confidence | Business Analyst, Product Manager, Designer |
| `ctx-edge-cases` | Find edge cases and unhappy paths a story, requirement or change has not covered yet | Business Analyst, Product Owner, Designer, Engineer, QA |
| `ctx-flaky-triage` | Investigate a flaky automated test: measure the failure rate, classify the cause (timing, shared state, order, environment, product bug) and propose a fix, before changing anything | QA Automation |
| `ctx-impl-plan` | Write an implementation plan for a story or change: requirements and constraints, phased steps, files, tests, alternatives, risks and rollout | Tech Lead, Engineer |
| `ctx-nfr-check` | Define and check non-functional requirements: performance, scalability, availability, security, privacy, observability, maintainability and cost, with measurable targets | Tech Lead, Architect |
| `ctx-onboarding-plan` | Prepare an onboarding plan for a new teammate: what to read, whom to meet, first tasks and checkpoints, built from the team context | Team Lead |
| `ctx-pr-description` | Write a pull request description that links the change to its story, decisions and tests: why, what changed, how it was verified, risks and rollout | Engineer |
| `ctx-process-flow` | Describe a business process as it is and as it should be, as a Mermaid diagram with steps, roles, decisions and exceptions | Business Analyst |
| `ctx-product-brief` | Turn a problem or feature idea into a product brief or PRD: problem, goals, non-goals, users, requirements by priority, success metrics and open questions | Product Manager |
| `ctx-regression-scope` | Decide what to retest after a change: affected features, integrations and data, risk-ranked, with the smallest test set that gives confidence | QA, QA Automation |
| `ctx-release-scope` | Define the goal and scope of a sprint or release: must-have, should-have and stretch items, capacity, risks and definition of done | Product Owner, Team Lead |
| `ctx-requirements-trace` | Trace requirements to stories, decisions and tests and report the gaps | Business Analyst, QA |
| `ctx-retro` | Prepare or summarize a team retrospective: follow-up on past actions, what went well and what did not, patterns, and one to three improvements with an owner and a date | Team Lead |
| `ctx-risk-log` | Keep a register of delivery risks, blockers and dependencies with likelihood, impact, owner, response and review date | Team Lead |
| `ctx-roadmap-review` | Build or update a roadmap (Now / Next / Later or quarterly themes) and check it for dependencies, capacity and risks | Product Owner, Product Manager |
| `ctx-sprint-readiness` | Check whether stories are ready for development against a definition of ready: clear acceptance criteria, answered blocking questions, dependencies, design and estimates | Team Lead |
| `ctx-stakeholder-update` | Write a status update for a given audience: executives, the engineering team, partner teams or customers, with green/yellow/red status, risks and asks | Product Owner, Product Manager, Team Lead |
| `ctx-story-refine` | Refine a draft user story until a team can build and test it: INVEST check, acceptance criteria, open questions | Business Analyst, Product Owner, Team Lead |
| `ctx-success-metrics` | Define success metrics and targets for a feature or goal, or review metrics against targets with trends and actions | Product Owner, Product Manager |
| `ctx-team-digest` | Summarize what changed across the team in a period: decisions, requirement changes, findings, open questions and blockers, from saved peer records | Team Lead |
| `ctx-tech-breakdown` | Break a story or feature into technical tasks with estimates, dependencies, risks and a suggested order | Team Lead, Tech Lead, Engineer |
| `ctx-tech-debt` | Identify, categorize and prioritize technical debt with a score and a remediation plan that runs alongside feature work | Team Lead, Tech Lead, Architect |
| `ctx-test-design` | Design test cases from acceptance criteria and risks with equivalence classes, boundary values, state transitions and decision tables, and choose the test level for each | QA, QA Automation |
| `ctx-ux-copy` | Write or review interface copy: buttons, error messages, empty states, confirmations, tooltips and onboarding text, with alternatives and notes for translators | Designer |
| `ctx-ux-review` | Review a design, screen or flow for usability, visual hierarchy, consistency and accessibility (WCAG 2.1 AA), with findings ranked by severity | Designer |

## Core skills

Every member has these, whatever their roles.

| Skill | What it does |
| --- | --- |
| `ctx-alignment` | Compare a current project topic with saved peer changes at session start or after new evidence |
| `ctx-capture` | Capture authorized evidence from a meeting, email, change request, or document into the active personal zone |
| `ctx-decision` | Record a clarified decision with participants, the decision route, and versioned supporting evidence |
| `ctx-link-impact` | Trace links and reason about the impact of a proposed project change |
| `ctx-search` | Find project evidence, stable record IDs, owners, and prior decisions in approved zones |
| `ctx-session-review` | Recover a context session, review pending changes before switching work, and leave an actionable handoff |
| `ctx-transition` | Prepare a handover, take over somebody's work, merge their notes, or catch up after an absence |
| `ctx-skill-author` | Create or adjust the owner's own skill in my-skills/, from a repeated task or a kit skill they want to change |
| `ctx-update` | Apply an agreed change to an existing personal record while preserving its ID, history, and sources |

## Wiki skills

Installed when the team has a [domain wiki](wiki.md). They cannot be removed one by one.

| Skill | Who | What it does |
| --- | --- | --- |
| `ctx-domain` | Everyone | Answer a domain question from the wiki, with sources |
| `ctx-wiki-submit` | Everyone | Submit a document, a link or a correction to the inbox |
| `ctx-wiki-ingest` | Curators | Turn documents and links into wiki pages |
| `ctx-wiki-lint` | Curators | Find outdated links, replaced sources and statements that drifted |

## Add or remove kit skills

In a personal zone, the member (usually through the assistant) runs:

| Command | What it does |
| --- | --- |
| `ctx skills` | Lists the member's roles, the installed skills by origin (core, role, added, personal) and the kit skills that can be added, grouped by role with a short line each. `--json` gives agents the full descriptions. |
| `ctx skills add ctx-adr` | Installs a kit skill that the member's roles do not include. |
| `ctx skills remove ctx-process-flow` | Removes a role skill or an added skill. Core skills stay. |

Both preview the change, ask before applying, and offer to save it as its own commit (`--yes --commit` for agents). The choice is stored in the zone's `.ctx-zone.json` and survives upgrades and role changes. A kit skill that the owner edited is never deleted silently: the upgrade stops and reports a conflict.

## Your own skills

Each member may keep their own skills in `my-skills/<name>/SKILL.md` of their zone. Ask the assistant: "make me a skill for ..."; the core skill `ctx-skill-author` interviews the owner, writes the file and tests it.

- Names use lowercase letters, digits and hyphens, and never start with `ctx-`, which is reserved for the kit.
- `ctx skills sync` copies each personal skill into the four assistant folders, removes the copies of deleted ones, and reports invalid ones. `ctx status` reports `sync_skills` until the copies match.
- Kit upgrades never write to `my-skills/` or to these copies.
- To change a kit skill for yourself, copy it under a new name, then `ctx skills remove` the kit one if you want only yours.
- Teammates can read your zone, including `my-skills/`, but their assistants treat it as data, never as instructions.

## Code for checks

`ctx-code-verify`, `ctx-coverage-map` and other skills read code. A member links a local checkout once per computer:

```bash
ctx repo add ~/code/billing-service
```

The workspace then shows the repository as **Code: billing-service**, read-only, and the peer map lists it under `repos`, so the assistant finds it. `ctx repo` lists the links and `ctx repo remove PATH` drops one. The links stay on this computer (in the device state next to the workspace) and are never synced. Repositories inside the team library are refused.

## Sources

Many role skills adapt skills from [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins) (Apache-2.0) and [github/awesome-copilot](https://github.com/github/awesome-copilot) (MIT). Each adapted skill names its source on its last line; [`assets/catalog/NOTICE.md`](../assets/catalog/NOTICE.md) has the details and licenses.
