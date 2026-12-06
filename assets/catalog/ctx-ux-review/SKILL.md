---
name: ctx-ux-review
description: 'Review a design, screen or flow for usability, visual hierarchy, consistency and accessibility (WCAG 2.1 AA), with findings ranked by severity. Use when asked to critique a mockup or screen, before handoff, or for an accessibility audit.'
---

# Review UX and accessibility

Ask for the design (link, screenshot or description), who it is for, the stage (exploration, refinement, final) and any focus.

1. **First impression**: what draws the eye first, is that right, is the purpose clear?
2. **Usability**: can the user reach the goal, are actions obvious, are there unnecessary steps, are errors preventable and recoverable?
3. **Hierarchy**: reading order, emphasis, whitespace, typography.
4. **Consistency**: design system components, spacing, colours, terms; similar things behave alike.
5. **Accessibility (WCAG 2.1 AA)**:
   - text contrast at least 4.5:1 (large text 3:1), UI components and graphics 3:1 (1.4.3, 1.4.11);
   - everything works with the keyboard, logical focus order, visible focus (2.1.1, 2.4.3, 2.4.7);
   - touch targets about 44 x 44 px;
   - labels and instructions for inputs, errors described in text (3.3.1, 3.3.2);
   - names, roles and values for components, alt text for images (4.1.2, 1.1.1).
6. Match the depth to the stage: early concepts get direction, final designs get detail.

## Output

```markdown
## UX review: <design>
**Overall:** what works and the biggest opportunity.
| # | Finding | Area | Severity (critical/major/minor) | WCAG | Recommendation |
### Priority fixes
```

Be specific ("the primary button competes with the navigation"), explain why, and propose a fix. Contrast values you cannot measure from the material are marked "to verify".

Adapted from anthropics/knowledge-work-plugins, design/skills/design-critique and design/skills/accessibility-review (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
