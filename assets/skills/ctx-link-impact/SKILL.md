---
name: ctx-link-impact
description: Trace links and reason about the impact of a proposed project change.
---

# Trace impact

Use this when asked “What might change if XLSX is added?” Use your index, approved peer records and verified work-item revisions.

1. Identify the proposed change, feature, release, scope, and evidence. Find outgoing and incoming references by stable ID or shared work item using ctx-search.
2. Trace source → requirement → decision → task or test. Label each connection as an explicit dependency, an inference to verify, or topical similarity. Include current owners, versions, and any missing links.
3. Return a compact impact list with the reason, locator, likely consequence, and check or responsible person. By default, report in chat. On owner approval, add relevant references to the active owner’s records and update their registers.

Example: The file-extension validation test cites the CSV-only R1 requirement. A test for a later release shares the feature but needs its release confirmed before it is included in the impact.
