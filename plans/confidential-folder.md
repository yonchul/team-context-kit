# Plan: Confidential folder

**Status:** not started · **Target:** an optional private folder per member, next to the team's shared zones, that no teammate can read or write

## Goal

Let a member, such as a project manager, keep context that helps their own work but that they do not want to share with the team, and keep it **inside the team library**, in the same workspace as their agent:

- the folder is `confidential/<handle>/` at the team root. In SharePoint it has its own permissions: only its owner can open it, and teammates can neither read nor write;
- the owner's agent can read it in a session when the owner asks, and the member sees it as a third folder in their VS Code workspace;
- the kit never reads it for anyone else: not in search, alignment, checks, the teammates' workspace map, archive or upgrade;
- teammates' kit warns when it can open a confidential folder that is not theirs, so a permission mistake is found by the team and not by chance.

## Non-goals

- **No protection from the administrators.** SharePoint site collection administrators, and Microsoft 365 retention and eDiscovery, can still reach the folder. The folder protects from **teammates**, not from IT or the site owner. A person who needs more must keep the material in their own storage, outside the team library.
- **The kit does not set SharePoint permissions.** As for `members/<handle>`, it prints exact steps and the administrator applies them.
- No encryption, no Git history and no records in the folder. It holds ordinary files that the owner organizes. SharePoint version history gives recovery.
- No sharing with a chosen subset of people in the first version. A second reader is added by hand in SharePoint, and the kit does not know about it.
- No change to records, the checker rules for shared zones, alignment or findings, except where this plan names them.

## How the kit works today

| Area | Location | What it does today |
| --- | --- | --- |
| Team layout | `lib/lifecycle.js` `applyInit` | Creates `manifest.json`, `TEAM.md`, `members/` and `requests/`. Each personal zone is `members/<handle>`, or `archive/<handle>` after offboarding (`lib/model.js` `memberRelative`). |
| Who reads whom | `lib/workspace.js` `writeWorkspace`, `approvedPeers` | Peer paths come from `manifest.members` through `memberRelative`. The workspace has **My Context** and **Team** (`members/`). Anything else under the team root is outside both. |
| Cross-zone commands | `lib/alignment.js`, `lib/check.js` | Search, alignment and the checker read peer zones by those same paths. |
| Permission steps | `lib/lifecycle.js` `accessChecklist`, `bin/ctx.js` `addMember` and `invitation` | Print the SharePoint grants: project group Read on the library, one person Contribute on their own `members/<handle>` with inheritance stopped. |
| Offboarding | `lib/lifecycle.js` `offboardPlan`, `applyOffboard` | Moves only `members/<handle>` to `archive/<handle>`. `lib/takeover.js` then copies records into the successor's zone. |
| Agent rules | `assets/rules/ACCESS.md`, `lib/templates.js` `teamGuide` | "Keep private material outside the sync root and Git, including stash." The guide says teammates can read everything in a zone. |
| Privacy docs | `README.md` Security and privacy, `docs/daily-work.md` (restricted transcripts), `docs/pilot.md` Establish the library | Tell people to keep restricted material **outside** the synced folder. |
| Standalone checker | `lib/check.js` | Shipped into every zone as `scripts/lib/check.js`; upgrades use `lib/checker-history.json`. |

The kit has no place where restricted material may live inside the library. This plan adds one.

## Decisions

1. **Location: `confidential/<handle>/` at the team root.** Not inside the zone: the zone is a Git repository that teammates read, including working files, stash, ignored files and old revisions, and Git tree objects store file names. Not under `members/`: code that lists `members/` must not meet it. A top-level folder is outside every existing peer read by construction.
2. **The administrator creates it and sets permissions before any content exists.** A folder created in the synced library inherits the project group's Read, so every teammate's OneDrive would download whatever the owner saved before inheritance is stopped. `ctx confidential` creates only a marker and a README. The owner saves content after the administrator confirms the permissions. Content saved earlier must be treated as shared.
3. **No registry.** The manifest and the zone name no one's confidential folder, so no shared file says who has one. The administrator knows from the permission change in SharePoint. The folder's existence is not hidden from library owners.
4. **Leak detection by teammates, not by the owner.** If SharePoint security trimming works, a teammate's synced library does not list `confidential/<other>`. If it does, `ctx doctor` and `ctx join` warn the teammate without opening any file. This is the only check the kit can make from a client.
5. **Rules for the owner's agent, not mechanical guards.** The kit cannot detect a quotation. The agent rule and the session review skill carry the policy: read when asked, never copy or cite into a shared zone. The checker flags only links and paths that point into `confidential/`.
6. **Owner-only in the first version.** One person per folder keeps the checks and the message simple.
7. **Independent of the storage plans.** The SharePoint steps are needed now. If `lib/storage/` exists when this is built, put them in the provider as `confidentialSteps(manifest, handle)`; otherwise extend `accessChecklist` and `addMember`.
8. **Rejected: personal OneDrive.** It is the strongest option against administrators and stays valid for people who need that. As the only option it fails the goal: the material is outside the project workspace, outside team retention, and deleted with the person's account.

## Open questions (answer in Phase 0)

| # | Question | Why it matters |
| --- | --- | --- |
| Q1 | After inheritance is stopped on `confidential/<handle>` and only the owner has Contribute, does the folder disappear from a teammate's OneDrive sync and from **Files** in the browser? | Decision 4 depends on it. |
| Q2 | Is the **Owners** group removable from the folder, and does the site collection administrator keep access regardless? | States the exact limit in the docs and in the printed steps. |
| Q3 | The owner already has Read on the library. Does Contribute on the folder let them create files there, and does a sync of a new subfolder work without the owner opening SharePoint? | The join and the first save. |
| Q4 | If a teammate synced the folder before inheritance was stopped, does OneDrive remove the local copy afterwards? Do version history and the recycle bin keep it for them? | Decides whether the "treat as shared" rule needs a recovery procedure. |
| Q5 | Can the owner re-share the folder with a link, and can the administrator forbid it for this folder only? | A sharing link defeats the folder. |
| Q6 | Does a library-wide **Check Permissions** or an access-request flow reveal the folder name to a teammate who cannot open it? | Whether existence leaks. |
| Q7 | Does a retention label or Purview policy on the library apply to this folder, and who can search it? | Wording of the limits. |
| Q8 | How does `ctx doctor` tell a library owner, for whom `confidential/*` is always visible, from a teammate with a mistake? | Avoids a permanent false warning for administrators. Candidate: a message that names both cases, plus `--administrator` to silence it. |

## Requirements

### Functional

- **FR1.** `ctx confidential --handle <handle>` (administrator, run in the team folder) previews and, with approval or `--yes`, creates `confidential/<handle>/` with `README.md` and `.ctx-confidential.json` (`schema_version`, `team_id`, `handle`, `created_at`). It writes no other file, changes no manifest and no zone, and refuses an archived member or an unknown handle. Running it again changes nothing.
- **FR2.** `ctx onboard` asks, with a framed note, **Does this person need a confidential folder?**, default no, and creates it through the same code. `--confidential` is the flag for scripts and `ctx member add`.
- **FR3.** For SharePoint the command prints the steps, with the owner's registered account and the real path:
  1. open `confidential/<handle>` in SharePoint, **Manage access → Advanced**, stop inheriting permissions;
  2. remove the project group, and remove any other entry that is not required;
  3. give the owner alone **Contribute**, and turn off sharing for the folder if Q5 allows;
  4. check with a teammate account that the folder is not listed (Q1), and record it;
  5. tell the owner they may save content only after step 4.

  It also states the limit from Q2 and Q7 in one sentence.
- **FR4.** `ctx join` adds a third folder **Confidential** to the owner's device workspace when `confidential/<handle>/` exists with a valid marker for this handle and team, and adds nothing otherwise. The folder is writable, and the workspace sets Git off for it (`git.autoRepositoryDetection` is already off). The device map `peers.json` never lists it, and no teammate's workspace shows it.
- **FR5.** Teammates' `ctx join` and `ctx doctor` list the entries of `confidential/` that they can open and that are not theirs, without opening any file inside. Each is a warning: "You can open `confidential/<name>`. It should be private. If you are a library owner this is expected, otherwise tell the administrator" (adjust after Q8). Nothing is deleted or changed.
- **FR6.** `ctx doctor` for the owner checks the marker, the path length with the same budget as the zone, and conflict copies in the folder. It does not hash or list file names in its output.
- **FR7.** Search, alignment, finding, review, archive, upgrade and offboard never read `confidential/`. `ctx offboard` prints a reminder that the folder is not moved: the administrator decides whether to return it to the owner, keep it or delete it, and it must not go to `archive/`.
- **FR8.** The checker flags a Markdown link or a path in a shared record that points into a `confidential/` folder, as a warning: teammates cannot open it, and the record may carry restricted material. It does not flag quotations (Decision 5).
- **FR9.** Managed text: `assets/rules/ACCESS.md` and `teamGuide` gain a generic paragraph, the same for every team and zone, so it does not reveal who has a folder: the owner's `confidential/<handle>` is private to its owner; the agent reads it only when the owner asks; nothing from it goes into a shared record, finding, handoff, commit message or citation without the owner's explicit decision; a shared conclusion needs a permitted source. The `ctx-session-review` skill adds a question about this before a commit.
- **FR10.** `local` storage creates the folder and prints that nothing enforces privacy on a single computer. The SharePoint steps are not printed.
- **FR11.** Documentation: a section **Confidential folder** in `docs/setup.md` (administrator and owner steps), the permission test in `docs/pilot.md`, the limits in `README.md` Security and privacy, the changed advice in `docs/daily-work.md` ("keep restricted material outside the synced zone" now points to this folder when the team allows it), `docs/commands.md`, `docs/troubleshooting.md` and a scenario in `docs/acceptance.md`.

### Non-functional

- No npm dependencies, no network calls, `schema_version` stays `1`.
- Existing teams keep working unchanged. The managed text and the checker change, so the template version rises, and `ctx upgrade --team` followed by `ctx upgrade` delivers them. Add the digests of the previously released `scripts/lib/check.js` to `lib/checker-history.json` if they are missing.
- Each requirement has a test that fails without the change.
- Questions keep the current style: framed note, recommended option preselected, a flag for every question.

## Design

### Layout

```text
<team-root>/
  manifest.json
  TEAM.md
  members/<handle>/            shared zone, one Git repository, teammates read
  confidential/<handle>/       private to its owner, no Git, own SharePoint permissions
    README.md                  what the folder is, the rule about shared records
    .ctx-confidential.json     marker
  requests/
  archive/
```

### Marker

`.ctx-confidential.json` carries `team_id` and `handle` so that `join` can reject a folder copied from another team or renamed. It contains nothing restricted.

### Leak check

`lib/confidential.js` exports `visibleForeign(root, ownHandle)`: it reads directory names under `confidential/` and returns those other than `ownHandle`. It uses `readdir` only and never opens a file, so a leak is not made worse by the check.

## Phases

### Phase 0: verify SharePoint behavior

Manual, with three accounts on a test library: a library owner, the folder owner and a teammate, and two computers. Use synthetic data. Answer Q1 to Q8, record the answers and client versions in **Decisions** with the date, and set the exact wording of FR3 and FR5.

Checks:

1. Create `confidential/<handle>`, stop inheritance and grant the owner alone. From the teammate's computer check the OneDrive folder, **Files** in the browser, **Check Permissions** and a direct URL.
2. Repeat in the opposite order: save a file first, then stop inheritance. Record what the teammate's computer keeps (Q4).
3. Try a sharing link from the owner. Record whether it works for the teammate (Q5).
4. As library owner and as site collection administrator, record what you can open (Q2, Q7).

**Done when:** every question has an answer and the steps in FR3 are exact.

### Phase 1: administrator side

`lib/confidential.js` with the layout, marker and `plan`/`apply` functions; the `ctx confidential` command; the `ctx onboard` question and flag; the SharePoint steps (FR1 to FR3, FR10).

### Phase 2: owner side

Workspace and `join` (FR4), owner checks in `doctor` (FR6), and the reminder in `offboard` (FR7).

### Phase 3: leak detection and checker

Teammate warnings (FR5) and the checker rule (FR8). The checker is part of the standalone scripts, so update `lib/checker-history.json` and test `ctx upgrade` on a zone created before the change.

### Phase 4: rules and documentation

Managed text and the review skill question (FR9), the documents in FR11 and a changelog entry. Run the new text through a real Copilot session as the pilot guide does: ask the agent to summarize a confidential file into a shared record and record the result.

## Tests

Add to `test/kit.test.js`. Each test must fail on the code before the change.

- `ctx confidential --handle anna` creates exactly `README.md` and `.ctx-confidential.json`, is idempotent, and refuses an archived or unknown handle.
- `ctx onboard` with and without the confidential answer; the flag form for scripts.
- A file with a unique token in `confidential/anna/` never appears in `ctx search`, `ctx alignment`, `ctx finding`, `ctx check`, `ctx archive`, `ctx upgrade` or the workspace map and workspace file of another member.
- `ctx join` for the owner adds the **Confidential** folder only with a valid marker for the same team and handle, and rejects a marker for another handle or team.
- `visibleForeign` lists foreign names without reading files; a teammate's `ctx doctor` warns and an owner's does not.
- `ctx offboard` leaves `confidential/<handle>` in place and prints the reminder.
- The checker warns on a link into `confidential/` in a shared record and stays quiet otherwise.
- `ctx upgrade` delivers the managed text and the checker to a zone created before the change.
- With `local` storage the SharePoint steps are not printed.

## Definition of done

- Phase 0 answers recorded and the printed steps match them.
- FR1 to FR11 implemented with tests that fail without the change.
- `node --test` passes and `npm pack --dry-run` includes `lib/confidential.js`.
- The two-account pilot in `docs/acceptance.md` records, for a real library: the teammate cannot list, open, download or write the folder in the browser and in the sync client, the owner can, and the listed limits are accurate.

## Risks

| Risk | Mitigation |
| --- | --- |
| Content saved before inheritance is stopped syncs to every teammate | Decision 2: the administrator creates the folder and the owner saves only after the check; the docs say to treat earlier content as shared. |
| A permission mistake goes unnoticed | FR5: teammates' `join` and `doctor` warn when they can open a foreign folder. The pilot test with two accounts is required. |
| The agent copies restricted text into a shared record | FR9 and FR8 reduce it, and nothing can fully prevent it. State it in the docs and ask the owner to read the diff before committing. |
| People believe the folder hides from IT | Say in the README, the printed steps and the guide that administrators and compliance tools can reach it. |
| A sharing link or an added reader widens access later | Q5; `doctor` cannot see it. The pilot guide asks the administrator to review the folder's access with the library's. |
| The same folder name leaks the person's role | Decision 3: no registry. The name is visible to library owners only if Q6 shows security trimming works. |
