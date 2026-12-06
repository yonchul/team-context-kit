---
name: ctx-design-handoff
description: 'Write a developer handoff spec from a design: layout, tokens, components, states, interactions, responsive behaviour, edge cases and accessibility. Use when a design is ready for engineering, or when engineers ask what a state or breakpoint should do.'
---

# Write a design handoff

1. Read the design and the story it implements (`ctx search`), so every screen links to a requirement.
2. Specify everything a developer would otherwise guess:
   - **Layout**: grid, spacing, breakpoints and what changes at each.
   - **Tokens**: reference design tokens (`spacing-md`), not raw values.
   - **Components**: name, variant, properties, special behaviour.
   - **States**: default, hover, focus, active, disabled, loading, empty, error, success, for every interactive element.
   - **Interactions**: click and tap, keyboard, gestures, transitions with duration and easing.
   - **Content**: character limits, truncation, long and translated text, missing data.
   - **Edge cases**: minimum and maximum content, slow connections, permissions.
   - **Accessibility**: focus order, labels and roles, keyboard behaviour, screen reader announcements.
3. Explain the why behind non-obvious choices so engineers can decide well in cases the spec misses.
4. List open questions for engineering and product.

## Output

```markdown
## Handoff: <screen or feature> (<handle:ID>)
### Overview
### Layout and breakpoints
### Tokens
### Components
### States and interactions
| Element | State | Behaviour |
### Content and edge cases
### Accessibility
### Open questions
```

Save the spec as a record linked to the story after the owner approves, and run `ctx check`.

Adapted from anthropics/knowledge-work-plugins, design/skills/design-handoff (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
