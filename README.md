# Team Context Kit

Team Context Kit gives each project member a versioned Markdown workspace for requirements, meeting evidence, decisions, and handoffs. When a member starts a GitHub Copilot session, the kit helps them see what peers are working on and where their notes disagree. The owner resolves questions in the team's usual channel and records the outcome with references to both sources.

For example, a product manager records “CSV is the only export format for R1,” while a business analyst records “XLSX is the only export format for R1.” The comparison shows both passages with their authors, revisions, and locators. The team can confirm the release, record the decision, and link the two original notes.

## Contents

- [Quick start with the synthetic demo](#quick-start-with-the-synthetic-demo)
- [How it works](#how-it-works)
- [Set up a SharePoint pilot](#set-up-a-sharepoint-pilot)
- [Work in a personal zone](#work-in-a-personal-zone)
- [Files and record format](#files-and-record-format)
- [Command reference](#command-reference)
- [Troubleshooting](#troubleshooting)
- [Develop and verify the kit](#develop-and-verify-the-kit)

## Quick start with the synthetic demo

Use Node.js 22 or later and Git. The CLI and the generated checker use Node.js built-ins and can run directly from a checkout. Open the generated files in VS Code to try the IDE workflow. Use corporate GitHub Copilot for the pilot.

From the kit checkout, run:

```sh
KIT_DIR="$PWD"
node bin/ctx.js demo
```

The demo creates an isolated local team called **Export Training** with two personal Git repositories, one for Anna and one for Yaroslav. It includes 25 labeled pairs of synthetic records and a saved draft in Anna's zone. The command prints:

| Output field | What to use it for |
| --- | --- |
| `root` | The path to the synthetic team directory. |
| `workspaces.anna`, `workspaces.yaroslav` | The `.code-workspace` files to open in VS Code. |
| `device_state` | The directory containing the workspace files and approved peer maps. |
| `active` | An example JSON topic for the alignment scan. |

Open Yaroslav's workspace and read `context/HANDOFF.md` under **My Context**. Anna's requirements appear under **Team**. In a new Copilot chat, try “Resume my context and compare Anna's notes on export for R1. Show both passages with their revisions.”

To inspect the same evidence without opening an IDE, replace the example paths below with the values printed by the demo. The quotation marks keep paths with spaces intact.

```sh
export CTX_STATE_DIR="/path/from/device_state"
cd "/path/from/root/members/yaroslav"
node "$KIT_DIR/bin/ctx.js" search "anna:PRD-20261129-0001" --limit 3
node "$KIT_DIR/bin/ctx.js" alignment --active "/path/from/active" --peer anna --limit 3
node scripts/check_context.js
```

The search resolves the stable record ID. The alignment output shows committed and saved working text when both are available. The checker validates the personal zone. For a guided exercise with finding classification, commits, and stash, follow the [training guide](docs/training.md).

Install a global `ctx` command with `npm install --global .` from the checkout, if wanted. Alternatively, replace `ctx` in the remaining examples with `node /absolute/path/to/team-context-kit/bin/ctx.js`.

## How it works

| Layer | Responsibility |
| --- | --- |
| **Team library** | A shared manifest identifies the team, the participating zones, the team glossary, and decision authority. SharePoint administrators control effective access through library and folder permissions. |
| **Personal zone** | Each person maintains their own files under `members/<handle>/`. The zone has a separate Git repository with local commits and stash. OneDrive sync can make saved notes visible to readers before the owner commits. |
| **Device workspace** | `ctx join` creates a VS Code workspace and an approved peer path map outside the synchronized library. **My Context** is the editable personal root. **Team** is the browsing root in the multi-root setup. |
| **Session review** | The kit reads authorized project files and Git revisions during a session. It presents candidates, tracks what was reviewed, verifies finding excerpts, and checks saved records. Copilot interprets the evidence and the participants make the decision. |

Peering uses approved absolute paths and read-only Git inspection. The IDE read-only settings help prevent accidental edits. Verify actual SharePoint and local agent permissions separately during onboarding. When the corporate harness loads peer instructions or permits a test edit, regenerate a single-root workspace and retest with approved peer paths. [Pilot verification steps](docs/pilot.md#verify-the-device-and-copilot)

## Set up a SharePoint pilot

### 1. Prepare the library and roster

Create a dedicated document library on the team SharePoint site and sync it with corporate OneDrive. Retain owner administration and give the project group Read. After creating each personal folder, retain project Read and grant Contribute to its assigned member. Use the SharePoint browser to confirm effective permissions for two ordinary accounts and review retention, version history, and sharing links. [SharePoint setup checklist](docs/pilot.md#establish-the-library)

Copy the [SharePoint config example](fixtures/sharepoint.example.json) and set the tenant and library URL to your organization. Use the library root URL. Review these fields with the team administrator:

| Field | What to provide |
| --- | --- |
| `storage` | `provider: "sharepoint"`, your tenant, and the URL of the dedicated library. |
| `glossary` | The agreed feature, release, and work item keys, such as `export`, `r1`, and `AB#42`. |
| `decision_authorities` | A route for each decision scope, including its responsible handle, delegation boundaries, and canonical source. |
| `allowed_ai_clients`, `ai_configuration`, `data_policy` | The approved clients, applicable client configuration, and the project data people may place in the library. |

Keep the onboarding roster in approved storage. Each entry needs a stable `handle`, a `display_name`, a corporate `email`, and a `roles` array. The [local config](fixtures/local-team.json) shows the same format under `members`. The kit uses the address for onboarding and local Git identity, and stores the handle, display name, and roles in the shared manifest.

### 2. Initialize the context

Run a preview using the path where OneDrive actually synced the library:

```sh
ctx init --name "Market Map" --parent "/path/to/synced/ProjectContext" \
  --config "/approved/config.json" --roster "/approved/roster.json"
```

Review the proposed paths, account and permission assignments, and decision routes. Approve the interactive prompt or repeat the command with `--yes` after review. The display name stays as entered and the derived folder slug uses ASCII kebab case. This example creates `ProjectContext/market-map/`. If the library root already matches the slug, use it directly or specify `--library-root`. If the name collides, pass an alternate `--folder-slug`. Rerunning init for the same context fills missing files and preserves existing records.

### 3. Join under each member's account

Sign in to corporate OneDrive, mark the member's zone **Always keep on this device**, and wait for sync to finish. Then run:

```sh
ctx join --root "/path/to/synced/ProjectContext/market-map" --handle anna \
  --roster "/approved/roster.json" --tenant contoso.onmicrosoft.com \
  --account anna@contoso.example
```

Open the generated workspace, review the template files in Source Control, and approve the first personal Git commit. An initial commit is required before using stash. The workspace and peer map default to `~/.team-context-kit`. When supplying `--state`, set `CTX_STATE_DIR` to the same directory for later sessions. Use `ctx workspace-path` from the zone to find the map.

Before onboarding the rest of the team, run the two-account read and write checks and record which agent customizations loaded. The corporate pilot covers actual permission behavior and synchronization. Use the [acceptance log](docs/acceptance.md) to record outcomes.

## Work in a personal zone

### Start and switch topics

Open the workspace and ask Copilot to resume your last handoff. The `ctx-session-review` skill reads the current state, open questions, and handoff and looks for pending changes. Before switching topics, inspect staged changes, unstaged changes, and new files. Review the recap and choose which files to commit or set aside.

Use VS Code **Source Control** to stage and commit selected files and **Timeline** to open an earlier revision. `ctx review` is the CLI equivalent for checking exact working bytes and preparing an approved commit or stash. Restore a named stash with Git's apply operation and verify the restored content before removing the stash.

### Capture, compare, and decide

1. Capture a meeting excerpt as a source with a speaker, revision, and timestamp or section. Put any unresolved scope questions in `context/OPEN-QUESTIONS.md`.
2. Run `ctx alignment` against the current topic and related work items. The output distinguishes the last accessible commit from saved working text and identifies unreadable or unreviewed material. It starts with up to ten peer records. To acknowledge reviewed coverage, repeat the same query with `--ack <scan-id>`.
3. Examine both passages. Determine whether there is parallel work, a conflict, a difference in scope, or insufficient evidence. Ask the appropriate person one specific question and save relevant evidence as a finding in your zone.
4. When the issue is resolved, write a local decision with scope, participants, outcome, and supporting sources. Use `accepted` when the recorded approver is authorized for that scope and the source has a precise locator. Use `reported` when the source records a decision that still needs formal confirmation. Link resolved findings to the decision.

The seven installed skills cover this workflow:

| Skill | Use it to |
| --- | --- |
| `ctx-search` | Find a record, owner, source, or revision by stable ID, topic, or terminology. |
| `ctx-capture` | Record new evidence and questions from a meeting, email, or document. |
| `ctx-link-impact` | Trace which requirements, decisions, tasks, and tests depend on a proposed change. |
| `ctx-update` | Edit a record in your zone while preserving its identity, sources, and history. |
| `ctx-alignment` | Compare your active topic with peers' authorized records and working revisions. |
| `ctx-decision` | Document a clarification, its approving authority, and the versioned evidence. |
| `ctx-session-review` | Resume a handoff, review working changes, and close the session. |

### Close the session

Update the affected records and registers. Record completed work, remaining questions, and a concrete next step in `context/HANDOFF.md`. Run `node scripts/check_context.js` from your zone. Review the diff before committing. Finish OneDrive sync before opening the same zone on another device.

### Archive finished context

Agents read the section registers first, so a record that is still listed there competes with current work. Archive finished records rather than old ones: a decision accepted two years ago can still apply, while last month's superseded draft does not.

| Tier | Records | How agents read them |
| --- | --- | --- |
| Current | drafts, records in review, accepted decisions, approved requirements, open findings, recent sessions | first, from the registers |
| Finished | resolved findings, done tasks, released changes, completed plans | on request or through a link |
| Retired | superseded, withdrawn, revoked, rejected, cancelled | as history only |
| Archived | anything under `archive/` | as history, by ID, or when nothing current answers |

`ctx archive` lists the records that can move:

- **Candidates:**
  - retired records;
  - finished records after 90 days (`--older-than`);
  - meetings and sessions after 90 days, except the latest session;
  - sources no current record cites.
- **Held back:** records cited by current work or by `context/` files, and records with uncommitted changes. They stay in place.
- **Due for review:** current records whose `last_reviewed` (or `updated`) is older than a year (`--review-after`). Age only prompts the owner to confirm, update, or retire them.
- **To restore:** archived records whose status is current again.

Preview a move with `ctx archive --id PRD-20261129-0001` and apply it with `--yes`. Only finished records move: an approved requirement, an accepted decision, or a stakeholder or runbook with status `current` stays until it is superseded, withdrawn or set to `archived`, and the command refuses records held by current work. The record keeps its ID and moves to `archive/`. It gains `archived_at` and `archived_from`, and the command updates registers, Markdown links and Obsidian links in the style they were written. `ctx archive --restore --id …` moves it back. A finding that reopens while archived returns to `findings/` automatically.

Links count as references, not only IDs, so a current record that links to a finished one by path also holds it back. `ctx search` and `ctx alignment` list archived and retired records after current ones and label each result with its `tier`. The generated workspace leaves `archive/` out of editor search.

Store restricted transcripts, private notes, and personal material outside the synced zone. A team reader may be able to see any working file, stash, or older revision stored there, including files ignored by Git.

## Files and record format

```text
<team-root>/
  manifest.json
  TEAM.md
  members/
    <handle>/
      AGENTS.md
      START-HERE.md
      CHANGELOG.md
      context/
        INDEX.md
        PROJECT.md
        STATE.md
        HANDOFF.md
        OPEN-QUESTIONS.md
        peers-seen.json
      sources/
      requirements/
      decisions/
      findings/
      sessions/
      templates/
      scripts/check_context.js
```

Each record is Markdown with one JSON object between the opening and closing `---` lines. Use `ctx new-id SRC` or the appropriate kind to generate a stable ID, then copy the corresponding template into its section and update that section's index. A record keeps its ID when renamed or moved.

| Kind | What it records |
| --- | --- |
| `SRC` | A versioned piece of evidence and where to verify it. |
| `MTG` | A meeting and its sources, questions, and next steps. |
| `PRD` | Product requirements, scope, and references. |
| `ADR`, `DEC` | An architecture or other project decision and how it was authorized. |
| `FND` | Two records that overlap or disagree, the exact evidence, and the outstanding question. |
| `SES` | A substantive session, verification, and the next step. |

Use a relative Markdown or Obsidian link inside a zone. Across zones use `handle:ID` with a path, heading or timestamp, and revision. For example, use `anna:PRD-20261129-0001` and cite the `Requirements` section at a commit SHA or mark the saved copy as `wip`. [Record and finding examples](docs/records.md)

## Command reference

Commands that make administrative or record changes normally show a preview. Approve it interactively or use `--yes` to apply the selected changes.

| Command | Purpose |
| --- | --- |
| `ctx init` | Preview and create a team root and personal zones from config and roster files. |
| `ctx member add --member new-member.json` | Add one member from a JSON roster entry and show the Contribute assignment for the administrator. |
| `ctx join` | Verify the roster and folder, initialize or check personal Git, and generate device-local workspace files. |
| `ctx join --single-root --peer anna` | Open only the owner's zone in the IDE while allowing the specified peer through the local map. Supply the same roster and account arguments for SharePoint. |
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
| `ctx offboard --handle anna --successor yaroslav` | Preview open questions and an archive move. Confirm handoff and revoked access before applying. |
| `ctx migrate-json` | Convert older YAML zones using the previous build's bundled parser. [Migration steps](docs/records.md#convert-a-zone-from-the-yaml-build) |

Run `ctx --help` for the full flag list.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| The kit cannot find the team or member | Run from the personal zone or supply the actual synced team path through `--root` and the member's `--handle`. Compare with `manifest.json`. |
| The peer map is missing or points to an old path | Rerun join from the current synced root and use the same `CTX_STATE_DIR` as the workspace. |
| A peer note is missing or marked unknown | Check library permissions, local availability, and OneDrive status. An unavailable Git copy or unopened placeholder can leave coverage incomplete. |
| Git reports conflict copies or fails an integrity check | Preserve accessible work, pause writes, and run `ctx doctor`. Use an isolated restore before resuming from a recovered copy. |
| A workspace shows a peer's agent instructions or permits a peer edit | Regenerate with `--single-root` and repeat the two-account checks with approved peer paths. |
| A decision fails validation | Confirm the decision scope, recorded approver, referenced SRC, and precise decision locator. Use the appropriate status for the evidence available. |

For sync divergence or restores, the [pilot guide](docs/pilot.md#diagnose-sync-and-restore) shows how to compare a local file with an independently downloaded SharePoint revision.

## Develop and verify the kit

```sh
node --test
node bin/ctx.js demo
npm pack --dry-run
```

The local suite covers initialization, joining, validation, scoped Git work, resumable alignment, findings, managed upgrades, diagnostics, and migration. Use the [corporate acceptance log](docs/acceptance.md) for live SharePoint, OneDrive, and Copilot checks.

The command entry point is `bin/ctx.js`. Runtime modules live in `lib/`, skills and rules in `assets/`, and synthetic scenarios in `fixtures/`. The [implementation plan](docs/design/team-context-implementation-plan.md) and [historical Azure Repos design](docs/design/team-context-azure-repos-archive.md) document the design decisions.
