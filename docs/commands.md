# Command reference

Commands that make administrative or record changes normally show a preview. Approve it interactively or use `--yes` to apply the selected changes. Setup commands print a readable summary; add `--json` for machine-readable output.

| Command | Purpose |
| --- | --- |
| `ctx init` | Ask for the team settings, preview, and create the team root and optionally the administrator's zone. `--config` and `--roster` files are still accepted. |
| `ctx onboard` | Add teammates one at a time and approve or decline access requests (`--approve`, `--decline`). Prints the Contribute grant and a message for the new member. `ctx member add --member FILE` does the same from a JSON entry. |
| `ctx team` | Add glossary keys, approved AI assistants and decision owners to the manifest. |
| `ctx join` | Pick or confirm the member, verify the account and folder, initialize or check personal Git, and generate device-local workspace files. `ctx join --request` asks to join the team. |
| `ctx join --single-root --peer anna` | Open only the owner's zone in the IDE while allowing the specified peer through the local map. |
| `ctx workspace-path` | Print the path to the device-local peer map. |
| `ctx search export --peer anna` | Search approved records by term or stable ID and report coverage. |
| `ctx alignment --active active.json` | Compare saved peer revisions for the active topic. Use `--limit` to review fewer records and `--ack` to confirm reviewed coverage. |
| `ctx finding --input finding.json` | Preview one finding with two verified excerpts and create or update the pair's record. |
| `ctx new-id SRC` | Print a unique identifier for the supplied record kind in the current zone. |
| `ctx check` | Validate records, sources, references, and section registers in the personal zone. A generated zone can also run `node scripts/check_context.js`. |
| `ctx archive` and `ctx archive --id ID` | List archive candidates, held records and review-due records, then preview and apply a move to `archive/` or a `--restore`. |
| `ctx review` and `ctx review apply` | Review Git status, diff and working bytes, then apply the approved commit or stash to exact paths. |
| `ctx doctor` | Check path lengths, Git integrity, possible conflict copies, and access symptoms. |
| `ctx upgrade --team` and `ctx upgrade` | Publish a template version to the manifest, then preview and apply managed updates and the standalone checker in each personal zone. A checker that matches neither the zone's recorded baseline nor a file an earlier build shipped is reported as a conflict; review the diff and repeat with `--replace-checker` to replace it. |
| `ctx offboard --handle anna --successor ben` | Preview open questions and an archive move. Confirm handoff and revoked access before applying. |
| `ctx migrate-json` | Convert older YAML zones using the previous build's bundled parser. [Migration steps](records.md#convert-a-zone-from-the-yaml-build) |

Run `ctx --help` for the full flag list.
