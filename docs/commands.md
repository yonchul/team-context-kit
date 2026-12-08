# Command reference

Commands that make administrative or record changes normally show a preview. Approve it interactively or use `--yes` to apply the selected changes. Setup commands print a readable summary; add `--json` for machine-readable output.

| Command | Purpose |
| --- | --- |
| `ctx init` | Ask for the team settings, preview, and create the team root and optionally the administrator's zone. `--config` and `--roster` files are still accepted. |
| `ctx onboard` | Add teammates one at a time and approve or decline access requests (`--approve`, `--decline`). Prints the Contribute grant and a message for the new member. `ctx member add --member FILE` does the same from a JSON entry. |
| `ctx team` | Add glossary keys, approved AI assistants and decision owners to the manifest, or change a member's roles (`--handle anna --role QA`), which changes their skills at their next upgrade. |
| `ctx status` | Say what the current folder needs next. In a personal zone: the zone's kit version against the team's, whether this computer is joined, unsaved changes, the teammates in view, and the skills for the member's roles; works offline. It reports `upgrade` when the roles changed and `sync_skills` when personal skills are not copied yet. In the team folder: the installed kit, the team version, the team copy in `.ctx/kit`, the latest release on GitHub (`--offline` skips it), members still waiting to upgrade, and access requests. `--json` gives `required_action` and `next` for agents. |
| `ctx join` | Find the team in the folders OneDrive syncs when run outside it, then pick or confirm the member, verify the account and folder, initialize or check personal Git, and generate device-local workspace files. `ctx join --request` asks to join the team. |
| `ctx join --single-root --peer anna` | Open only the owner's zone in the IDE while allowing the specified peer through the local map. |
| `ctx workspace-path` | Bring the device-local peer map up to date with the manifest and print its path. |
| `ctx search export --peer anna` | Search approved records by term or stable ID and report coverage. Without `--peer`, matches in the domain wiki are listed apart under `wiki`. |
| `ctx alignment --active active.json` | Compare saved peer revisions for the active topic. Use `--limit` to review fewer records and `--ack` to confirm reviewed coverage. |
| `ctx finding --input finding.json` | Preview one finding with two verified excerpts and create or update the pair's record. |
| `ctx new-id SRC` | Print a unique identifier for the supplied record kind in the current zone. |
| `ctx check` | Validate records, sources, references, and section registers in the personal zone. A generated zone can also run `node scripts/check_context.js`. |
| `ctx archive` and `ctx archive --id ID` | List archive candidates, held records and review-due records, then preview and apply a move to `archive/` or a `--restore`. |
| `ctx review` and `ctx review apply` | Review Git status, diff and working bytes, then apply the approved commit or stash to exact paths. |
| `ctx doctor` | Check path lengths, Git integrity, possible conflict copies, and access symptoms. |
| `ctx upgrade --team` and `ctx upgrade` | `--team` publishes the installed kit: the version in the manifest and the team copy in `.ctx/kit`. In a personal zone, `ctx upgrade` previews and applies the managed updates and the standalone checker, refreshes this computer's workspace, and with `--commit` saves the update as its own commit. While a zone is behind the team, `search`, `alignment`, `finding`, `new-id` and `archive` refuse to run. A checker that matches neither the zone's recorded baseline nor a file an earlier build shipped is reported as a conflict; review the diff and repeat with `--replace-checker` to replace it. |
| `ctx skills` | List your roles, the installed skills (core, role, added, personal) and the kit skills you can add. `--json` for agents. |
| `ctx skills add NAME` and `ctx skills remove NAME` | Install a kit skill your roles do not include, or remove a role or added skill. Previews, asks, and with `--commit` saves the change as its own commit. Core skills stay. |
| `ctx skills sync` | Copy your own skills from `my-skills/` to the assistant folders and remove copies of deleted ones. Kit upgrades never touch them. |
| `ctx repo add PATH` | Link a local code repository on this computer. The workspace shows it read-only for code checks. `ctx repo` lists links; `ctx repo remove PATH` drops one. |
| `ctx wiki init` | Create the optional domain wiki in the team folder. `ctx team --add-curator anna` and `--remove-curator` change who may edit it. |
| `ctx wiki`, `check`, `start`, `finish`, `cancel` | See who is working on the wiki, check its sources, and run a curator's session. [Domain wiki](wiki.md#commands) |
| `ctx transition` | Link the person who leaves or is away with the one who takes over, a teammate (`--from anna --to ben`) or a new person (`--display-name`, `--email`). `--temporary` for an absence, `--decide` to let them decide the same topics, `--end` to finish. [Guide](transition.md) |
| `ctx offboard` | Archive the folder of somebody who leaves and pass the work to the linked person, `--successor ben`, or nobody yet. `--finished` when nobody continues it. With `--yes` on SharePoint, `--confirm-revocation` is required. |
| `ctx takeover` | In the successor's zone: preview and copy the records of the person who left, as one commit. |
| `ctx migrate-json` | Convert older YAML zones using the previous build's bundled parser. [Migration steps](records.md#convert-a-zone-from-the-yaml-build) |

Run `ctx --help` for the full flag list.
