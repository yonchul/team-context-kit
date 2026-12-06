---
name: ctx-product-brief
description: 'Turn a problem or feature idea into a product brief or PRD: problem, goals, non-goals, users, requirements by priority, success metrics and open questions. Use when starting a new feature, scoping an initiative, or writing a spec from a vague request.'
---

# Write a product brief

1. Clarify the ask conversationally, most important questions first: the user problem and who has it, the target users, how success is measured, constraints (dates, regulation, dependencies) and prior attempts. Search the zone and peers with `ctx search` for related PRD, RES, BUS and DEC records before asking.
2. Write the brief:
   - **Problem**: 2-3 sentences with evidence (research, support data, metrics) and the cost of not solving it.
   - **Goals**: 3-5 measurable outcomes, not outputs ("cut time to first export by half", not "build an export wizard").
   - **Non-goals**: 3-5 adjacent things out of scope, each with a reason.
   - **Users and stories**: specific user types; stories as "As a ..., I want ... so that ...".
   - **Requirements**: P0 (cannot ship without), P1 (fast follow), P2 (later, but design for it). Each with acceptance criteria.
   - **Success metrics**: leading (days to weeks) and lagging (weeks to months), with target, method and review date. See ctx-success-metrics.
   - **Open questions**: each tagged with who answers and whether it blocks.
   - **Timeline**: hard dates, dependencies, phases if too big for one release.
3. Challenge every P0: "would we really not ship without it?". If everything is P0, nothing is.
4. Offer follow-ups: ctx-story-refine for the stories, ctx-design-brief for design.

Create the brief as a PRD record with `ctx new-id PRD` and the template in `templates/`, status `draft`. Run `ctx check` and show the diff before any commit.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/write-spec (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
