---
name: ctx-nfr-check
description: 'Define and check non-functional requirements: performance, scalability, availability, security, privacy, observability, maintainability and cost, with measurable targets. Use when a PRD lacks quality requirements, before an architecture review, or before a release.'
---

# Check non-functional requirements

1. Read the PRD, ADR and ARC records for the scope (`ctx search`).
2. For each quality attribute, find or propose a measurable requirement:
   - **Performance**: response time at a percentile under a given load ("p95 under 300 ms at 50 requests per second").
   - **Scalability**: expected growth and the limit of the current design.
   - **Availability and recovery**: target uptime, recovery time and data loss limits, degradation behaviour.
   - **Security**: authentication, authorization, input validation, secrets, audit.
   - **Privacy and compliance**: personal data, retention, deletion, data location.
   - **Observability**: logs, metrics, traces, alerts for the new behaviour.
   - **Maintainability and operability**: deployment, configuration, runbooks.
   - **Cost**: infrastructure and licences at expected load.
3. Mark each as stated (with source), proposed (needs approval) or unknown (who decides).
4. For each, say how it will be verified: load test, review, monitoring, checklist.

## Output

```markdown
## Non-functional requirements: <scope>
| Attribute | Requirement | Status | Source or owner | Verification |
### Gaps and risks
```

Add approved requirements to the PRD with ctx-update. Do not invent numbers: when no basis exists, propose a range and ask.

Adapted from anthropics/knowledge-work-plugins, engineering/skills/system-design (Apache-2.0). Changed for team-context-kit: zone records, citations and boundaries.
