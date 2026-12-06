---
name: ctx-process-flow
description: 'Describe a business process as it is and as it should be, as a Mermaid diagram with steps, roles, decisions and exceptions. Use when mapping a workflow, explaining a change to stakeholders, or finding gaps between the current and target process.'
---

# Map a process flow

1. Collect the sources: meeting notes, requirements, decisions and, when available, `ctx-code-verify` results. Cite each with `handle:ID`.
2. Name the process, its trigger, its end states and the roles (people and systems) that take part.
3. Write the current process (as is) step by step: who does what, with which data, which decisions branch it, and what happens on errors or timeouts. Mark steps nobody has confirmed as assumptions.
4. Write the target process (to be) the same way. Mark each changed step and link the requirement or decision behind it.
5. Draw both as Mermaid `flowchart` diagrams with one lane per role (subgraphs) and labelled decision branches. Keep one diagram under about 25 nodes; split larger processes into sub-processes.
6. List the gaps: changed responsibilities, new data, manual steps, missing exception handling, and open questions with who answers.

## Output

```markdown
## Process: <name>
Trigger: ... | End states: ... | Roles: ...
### As is
```mermaid
flowchart LR
```
### To be
### Changes and gaps
| Step | Change | Source | Open question |
```

Save the result as a BUS record from `templates/` with `ctx new-id BUS` after the owner approves, run `ctx check` and show the diff.
