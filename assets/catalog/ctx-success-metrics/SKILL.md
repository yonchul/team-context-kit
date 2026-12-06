---
name: ctx-success-metrics
description: 'Define success metrics and targets for a feature or goal, or review metrics against targets with trends and actions. Use when writing a PRD, setting OKRs or KPIs, preparing a metrics review, or investigating a sudden change in a number.'
---

# Define or review success metrics

## Define
1. Start from the goal or PRD. Ask what outcome would show the feature worked for users and for the business.
2. Pick a small set:
   - **Leading** (change within days or weeks): adoption, activation, task completion, time to complete, error rate, frequency of use.
   - **Lagging** (weeks or months): retention, revenue, satisfaction, support tickets, win rate.
   - At most one north-star metric that moves when users get value.
3. For each metric write the definition, data source, query or method, baseline, target (commit and stretch), segment and the date it is reviewed. A target without a baseline is a guess: say so.
4. Add guardrail metrics that must not get worse (performance, errors, cancellations).

## Review
1. For each metric: current value, trend vs previous period, vs target, rate of change, anomalies.
2. Separate signal from noise: seasonality, releases, tracking changes, small samples.
3. Report bright spots, concerns with likely causes marked as hypotheses, and recommended actions with owners.

## Output

```markdown
## Metrics: <feature or goal>
| Metric | Type | Definition | Source | Baseline | Target | Review date |
### Guardrails
### Review <period>: scorecard, trends, actions
```

Never invent numbers: if data is missing, write "unknown" and who can provide it. Save agreed metrics in the PRD (ctx-update) or as a BUS record.

Adapted from anthropics/knowledge-work-plugins, product-management/skills/metrics-review (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
