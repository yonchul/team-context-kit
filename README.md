# Team Context Kit

Team Context Kit gives each project member a Markdown workspace with personal Git history. At the start of a session, Copilot can review the handoff, compare saved peer notes with their committed versions, and record discrepancies with two sources. The team keeps its ordinary channel for discussion.

The beta profile uses a dedicated SharePoint library, corporate OneDrive, VS Code and GitHub Copilot. A local training profile runs the same file and Git workflows with synthetic data.

## Run the training project

Install Node.js 22+ and Git. The kit and generated checker use Node.js built-ins. VS Code with corporate Copilot is needed for the IDE exercises.

```sh
node --test
node bin/ctx.js demo
```

The demo prints the paths to Anna’s and Yaroslav’s workspaces, a device state directory, and an active-topic JSON file. It creates independent Git repos with 25 labeled scenario pairs and leaves a saved draft in Anna’s zone. Open a generated `.code-workspace` in VS Code. Ask Copilot to resume the handoff and check export for R1. Follow the [training guide](docs/training.md).

To use the `ctx` command everywhere, run `npm install --global .` or install the tarball produced by `npm pack`. From this checkout, any example command can also use `node /path/to/team-context-kit/bin/ctx.js`.

## Set up the pilot

1. Create and sync a dedicated SharePoint library. Configure effective permissions and retention with the library and site owners. Follow the [pilot guide](docs/pilot.md).
2. Adapt the [SharePoint config example](fixtures/sharepoint.example.json), including the permitted project data and approved client configuration. Create an onboarding roster with `handle`, `display_name`, corporate `email`, and a `roles` list for each member. The [local example](fixtures/local-team.json) contains the same roster format under `members`. Keep the roster in an approved location and update it when adding members. Corporate addresses are used for onboarding and local Git metadata.
3. Run `ctx init` or the command below. Review identities, paths, expected permissions and decision routes. Repeat with `--yes` after approval if running without an interactive terminal. Choose another `--folder-slug` if the default is occupied or unsuitable. When reusing a custom slug, select the existing context directory or pass it again.
4. Each person joins under their own corporate account and runs the two-account tests in the pilot guide. Open their workspace and inspect the initial changes in Source Control. The owner approves the first commit.

```sh
ctx init --name "Карта ринку" --parent "/path/to/synced/ProjectContext" \
  --config /approved/config.json --roster /approved/roster.json
ctx join --root "/path/to/synced/ProjectContext/karta-rynku" --handle anna \
  --roster /approved/roster.json --tenant contoso.onmicrosoft.com \
  --account anna@contoso.example
```

When the selected library directory itself matches the slug, init can place the manifest directly there. Use `--library-root` to specify this explicitly. The SharePoint URL in the config is the library root URL, including its decoded server-relative path. A first setup requires valid storage, glossary and allowed client configuration. The manifest retains the team identity and template version. Re-running init fills missing files for that release and preserves existing files.

## Daily use

- Open the workspace and start a new chat with “Resume my context and see what changed for this topic.” The seven skills cover search, capture, impact, update, alignment, decision and session review.
- Check the two passages yourself before acting on a finding. Work with the colleague who owns the evidence. Save the clarification and sources in your own decision log.
- Review your pending topics before switching work. Use VS Code Source Control and Timeline to commit and inspect history, or use `ctx review` for a byte-sensitive recap before a scoped commit or stash.
- End a substantive session with a handoff and `node scripts/check_context.js` from your zone. The generated checker needs Node.js and its included runtime.
- Follow the [record format and fixture examples](docs/records.md) for stable IDs, exact locators and decided scope.

The shared root contains `manifest.json`, `TEAM.md`, and `members/<handle>/`. Workspace files and the approved local peer map default to `~/.team-context-kit` outside OneDrive. If you use a custom `--state`, set `CTX_STATE_DIR` to the same directory for subsequent CLI calls. A relocatable member zone discovers the current map from its team ID and handle.

## Operate the kit

| Command | Result |
| --- | --- |
| `ctx member add --member new-member.json` | Previews a new zone and its account’s Contribute grant. |
| `ctx join --single-root` | Regenerates an existing member’s workspace with their zone alone. For SharePoint, pass the same account and roster arguments. Add repeated `--peer` for the allowed absolute read paths. |
| `ctx doctor` | Reports path budgets, Git integrity, potential copies and local permission symptoms. See [cloud evidence](docs/pilot.md#diagnose-sync-and-restore). |
| `ctx upgrade --team` then `ctx upgrade` | Admin publishes the kit version. Members review and apply managed block changes and commit in their own zone. |
| `ctx offboard --handle anna --successor yaroslav` | Previews open questions and the archive move. Follow the handoff and access revocation checklist before applying. |

Run `ctx --help` for all command flags. For an existing zone generated by the YAML build, see the [JSON migration notes](docs/records.md#convert-a-zone-from-the-yaml-build). The [implementation plan](docs/design/team-context-implementation-plan.md) and [historical Azure Repos design](docs/design/team-context-azure-repos-archive.md) are maintained together as references. The format used by this build is documented in the [record guide](docs/records.md).
