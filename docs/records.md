# Records and evidence

Copy a template into its section and use `ctx new-id SRC` or the corresponding kind to choose a fresh ID. Keep the metadata as one JSON object between the opening and closing `---` lines, followed by the Markdown body. Set `schema_version` to `1` and use JSON arrays for `source_ids`, `supersedes`, `topics` and `work_items`. Add a linked row to the section README. A moved record keeps its ID. Use relative links within a zone and cite peers by `handle:ID` with locator, path and revision. Use `[[handle:ID#Heading]]` or record the equivalent locator in prose.

## Lifecycle and archive

Set a final status when a record stops applying (`superseded`, `withdrawn`, `revoked`, `cancelled`) and link the replacement with `supersedes`. When the owner confirms that an unchanged record still applies, set the optional `last_reviewed` date. Age alone never archives a record. Run `ctx archive` after a release closes or monthly, agree the IDs with the owner, preview `ctx archive --id ID`, and apply with `--yes`. The record moves to `archive/` with its ID and gains `archived_at` and `archived_from`. The command updates both registers and relative links but never rewrites quoted evidence. Records cited by current work stay in place until that work finishes. Use `--restore` to bring a record back.

## Example alignment input

In the synthetic demo use the HEAD values of the independent repos for the two committed excerpts, or use `wip` for a verified saved difference. Place only permitted material in scratch files and remember that the zone can sync.

```json
{
  "class": "incompatible_claims",
  "subject": "r1-export-format",
  "ask": "yaroslav",
  "question": "Which format is authoritative for customer export in R1?",
  "consequence": "The export screen and validation tests would implement different formats.",
  "evidence": [
    {
      "record": "yaroslav:PRD-20261129-0001",
      "path": "requirements/PRD-20261129-0001.md",
      "revision": "<Yaroslav's commit SHA>",
      "locator": "Requirements",
      "quote": "CSV is the only export format for R1."
    },
    {
      "record": "anna:PRD-20261129-0001",
      "path": "requirements/PRD-20261129-0001.md",
      "revision": "wip",
      "locator": "Requirements",
      "quote": "XLSX is the only export format for R1."
    }
  ]
}
```

`ctx finding --input temp/finding.json` previews the change. On approval add `--yes`. The helper checks exact quote bytes and local references. The model and the owner assess the meaning and evidence. A repeated pair updates the same FND. To resolve it, set `status: resolved` and `resolution_decision_id` to a local DEC that records the conclusion, date, participants and source IDs. Include the two versioned references in the decision body and update both registers.

An accepted DEC or ADR needs an explicit approving person authorized for the decision scope, and an exact locator in the cited SRC. The checker validates metadata and presence of the locator. Read the approved canonical source to confirm what the person actually approved.

## Convert a zone from the YAML build

1. Back up the relevant files. Before migrating, copy the trusted `scripts/lib/js-yaml.cjs` from an old generated zone to a local directory outside the team library. Only this one-time converter uses it.
2. Preview the shared manifest conversion as the library administrator with `ctx migrate-json --team --root /synced/context --legacy-parser /local/js-yaml.cjs`. Repeat with `--yes` to apply. Convert onboarding config and roster files with `ctx migrate-json --legacy-parser /local/js-yaml.cjs --input /approved/roster.yaml > /approved/roster.json`.
3. Each owner previews `ctx migrate-json --legacy-parser /local/js-yaml.cjs` from their zone and applies it with `--yes`. For an archived zone the administrator can supply `--root` and `--handle`. The converter updates record headers, templates, managed instructions, and the checker. It retains record IDs, Markdown bodies, and completed peer scan SHAs. It clears partial pages that still refer to YAML snapshots.
4. Run the checker, review the diff, and commit the conversion as a new commit. Rerun `ctx join` for the new device map. Resume peer scans once the active zones have converted and synced. Open earlier YAML revisions through Git Timeline to inspect historical evidence.

## Import existing personal records

1. Make a copy in approved storage outside the live zone. Match the old record kinds to the current section and keep original IDs and links. Legacy date-plus-three-digit IDs are accepted. Use FND for new alignment findings.
2. Set schema version 1. Convert comma-delimited references to JSON arrays with the actual IDs. Use an empty list for confirmed absence. For missing provenance, record `evidence_state: unknown` and add an open question describing what could not be determined. Map source metadata, including the actual event versus capture date and original locator, into the SRC template. Keep original values if precision is limited.
3. Keep approved quotations and locators. For non-English evidence, include an authorized original excerpt or accessible original link and an **English rendition** with who translated it, when, and what remains uncertain. Review unknown statuses with the original author.
4. Update the registers, run the checker, review the actual diff, and commit after approval. Preserve the pre-import copy separately through verification.
