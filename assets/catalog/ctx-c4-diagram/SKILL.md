---
name: ctx-c4-diagram
description: 'Draw C4 architecture diagrams (system context, containers, components) in Mermaid from records and, read-only, from code. Use when explaining a system to new people, preparing an architecture review, or documenting a change.'
---

# Draw C4 diagrams

1. Collect sources: ARC and ADR records (`ctx search`), integration notes and, read-only, linked code (`ctx workspace-path`, `repos`) for services, deployables and data stores.
2. Pick the level the audience needs:
   - **Context**: the system, its users and external systems.
   - **Container**: applications, services, databases, queues, and how they talk (protocol, sync or async).
   - **Component**: the main parts inside one container.
3. Draw with Mermaid (`flowchart` with subgraphs, or `C4Context` and `C4Container` when the viewer supports them). Label every arrow with what flows and how. Keep a diagram under about 20 elements.
4. Add a legend and a table of elements with a one-line responsibility and the source record or code path.
5. Mark elements you inferred from code but nobody confirmed.

## Output

```markdown
## C4 <level>: <system>, as of <date or commit>
```mermaid
flowchart LR
```
| Element | Type | Responsibility | Source |
### Assumptions
```

Save the diagram in an ARC record after the owner approves, and run `ctx check`.
