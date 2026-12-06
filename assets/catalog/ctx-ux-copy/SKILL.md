---
name: ctx-ux-copy
description: 'Write or review interface copy: buttons, error messages, empty states, confirmations, tooltips and onboarding text, with alternatives and notes for translators. Use when naming an action, wording an error or confirmation, or reviewing the text of a screen.'
---

# Write UX copy

Ask for the screen or flow, what the user is trying to do and how they feel there, the tone, and limits (characters, platform). Use the team's terms from the glossary and existing records so the same thing has one name everywhere.

Principles: clear, concise, consistent, useful, human.

- **Buttons and actions**: start with a verb and name the result ("Export report", not "Submit").
- **Errors**: what happened, why, and how to fix it. Never blame the user.
- **Empty states**: what this is, why it is empty, how to start.
- **Confirmations**: name the action and the consequence ("Delete 3 files? This cannot be undone."); label buttons with the action ("Delete files" / "Keep files").
- **Tooltips**: short and never obvious.
- **Loading**: set expectations.
- **Onboarding**: one idea at a time.

Adapt tone: success is warm but brief, errors are calm and helpful, warnings are clear and actionable.

## Output

```markdown
## Copy: <context>
**Recommended:** <element>: <text>
| Option | Text | Tone | Best for |
### Why
### Notes for translators (expansion, idioms, variables, plural forms)
```

Copy for a product in several languages is written in the source language first; flag strings that will not fit after translation.

Adapted from anthropics/knowledge-work-plugins, design/skills/ux-copy (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
