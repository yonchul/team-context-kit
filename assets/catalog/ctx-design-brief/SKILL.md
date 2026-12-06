---
name: ctx-design-brief
description: 'Turn a story or PRD into a design brief: users, goals, scenarios, content, constraints, states to design and open questions. Use when design work on a feature starts, or when a designer receives a story without enough context.'
---

# Write a design brief

1. Read the story or PRD and its sources with `ctx search`, plus research (RES) and decisions (DEC) in the same scope.
2. Write the brief:
   - **Problem and goal** in the user's terms, and how success is measured.
   - **Users and context**: who, on which device, how often, in what situation.
   - **Key scenarios**: the main path and the most important alternative paths, step by step.
   - **Content and data**: what the user sees and enters, with realistic examples, limits and languages.
   - **States to design**: empty, loading, partial, error, success, no permission, very long content.
   - **Constraints**: design system components, platform, accessibility (WCAG 2.1 AA), technical limits from engineers, legal text.
   - **Out of scope**.
   - **Open questions** with who answers.
3. Link the edge cases from ctx-edge-cases when they exist, and note the ones that need a design decision.

## Output

```markdown
## Design brief: <feature> (<handle:ID>)
### Problem and goal
### Users and context
### Scenarios
### Content and data
### States to design
### Constraints
### Out of scope
### Open questions
```

Save the brief as a BUS or PRD-linked record after the owner approves and run `ctx check`.
