---
name: ctx-discovery-synthesis
description: 'Synthesize interviews, surveys, support tickets or feedback into themes, insights and opportunities, each with evidence and confidence. Use when customer interviews or usability tests are done, when feedback piles up, or before deciding what to build next.'
---

# Synthesize discovery research

1. Collect the inputs the owner may use with the agent: notes, transcripts, survey exports, ticket summaries. Save only permitted excerpts as SRC records with locators (rules/PROVENANCE.md). Never paste personal data into records.
2. For each source extract observations, short quotes, behaviours (what people did, not only what they said), pain points, workarounds, positive signals and context (segment, experience).
3. Group observations into themes (affinity mapping). For each theme count how many sources support it.
4. Rank themes by frequency and impact: high/high first; low frequency but high impact matters for a segment; high frequency but low impact is quality of life.
5. Write each insight with its evidence and a confidence level: High (several sources and methods agree), Medium (suggestive), Low (an early signal). Triangulate with analytics or other studies when available.
6. Turn insights into opportunities and recommendations, and list questions for further research.

## Output

```markdown
## Research synthesis: <study>, <dates>, <n> sources
### Summary
### Themes
| Theme | Insight | Evidence (SRC IDs) | Frequency | Impact | Confidence |
### Opportunities and recommendations
### Segments
### Open questions
### Method and limits
```

Save the synthesis as a RES record with `ctx new-id RES` after the owner approves. Label anything not backed by a source as an assumption.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/synthesize-research and design/skills/research-synthesis (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
