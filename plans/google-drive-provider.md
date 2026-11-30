# Plan: Google Drive storage

**Status:** not started · **Target:** a new storage provider `gdrive` next to `sharepoint` and `local`

## Goal

Let a team keep its context in a Google Drive folder that **Google Drive for desktop** syncs to each computer, with the same rules as the SharePoint setup:

- one personal zone per member, with its own local Git repository and no remote;
- the member writes only to their own zone, and teammates read it;
- the kit makes no network calls. Google Drive for desktop does all sign-in and syncing, and the administrator sets sharing in the Drive web interface.

## Non-goals

- No Google Drive API, no OAuth and no tokens in the kit. Folder creation goes through the local synced folder, and sharing is a checklist the kit prints. A later plan may add optional API sharing.
- No Google Docs or Sheets formats. Records stay Markdown and JSON files.
- No change to records, the checker rules, alignment or findings, except where this plan names them.

## How the kit works today

The storage-specific code that this plan touches:

| Area | Location | What it does for SharePoint today |
| --- | --- | --- |
| Manifest validation | `lib/model.js` `validateManifest` | Allows `provider` `sharepoint` or `local`; requires `tenant` and an HTTPS `library_url` for SharePoint. |
| Init | `lib/lifecycle.js` `planInit` | Treats a parent folder named like the slug as the library root (`library_root`) for SharePoint. |
| Init questions | `bin/ctx.js` `teamSettings`, `guessTenant`, `notes.storage/library/tenant` | Asks for the provider, library address and tenant. |
| Summaries | `bin/ctx.js` `describeStorage`, `zoneInLibrary` | Prints the storage and the folder path inside the library. |
| Permissions checklist | `lib/lifecycle.js` `accessChecklist` | SharePoint grants printed by `init` and `--json` output. |
| Onboard message | `bin/ctx.js` `invitation`, `addMember` | Prints the Contribute grant and the OneDrive steps for the new member. |
| Join account check | `lib/lifecycle.js` `inspectJoin`; `bin/ctx.js` `join` | Requires `--account` and `--tenant` matching the registered account, or an interactive confirmation of the OneDrive sign-in. |
| Request message | `bin/ctx.js` `requestAccess` | Reminds the person to wait for OneDrive sync. |
| Device state location | `lib/workspace.js` `devicePaths` | Refuses workspace state inside the team root, OneDrive variables or `~/Library/CloudStorage`. |
| Path limits | `lib/workspace.js` `pathBudget` | Adds a SharePoint cloud path limit of 400 characters. |
| Doctor | `lib/doctor.js` | OneDrive sync status and the SharePoint cloud comparison message. |
| Conflict copies | `lib/check.js` `conflictCopies` | Recognizes OneDrive conflict file names. This file is shipped into every zone as the standalone checker. |
| Docs | `docs/onedrive.md`, `docs/setup.md`, `docs/pilot.md`, `README.md` | SharePoint and OneDrive instructions. |

## Decisions

1. **Sync client:** Google Drive for desktop on macOS and Windows. The kit reads and writes the local folder only.
2. **Sharing is manual.** The administrator shares folders in the Drive web interface. The kit prints exact steps with the account and folder.
3. **Account check:** on macOS the sync path contains the signed-in account (`GoogleDrive-<email>`), so `ctx join` verifies it automatically. Where the path does not show it, join asks the member to confirm, as it does for OneDrive.
4. **Git needs local files.** The member's own zone must be stored on the device: **Mirror files** for My Drive, or **Available offline** for the zone folder in streaming mode.
5. **No new dependencies and no network code.** The security statement in the README stays true.

## Open questions (answer in Phase 0)

| # | Question | Why it matters |
| --- | --- | --- |
| Q1 | My Drive or a Shared drive as the team location? | Ownership and permissions differ; see below. |
| Q2 | In a Shared drive, can one member get Editor on their own folder while other members have Viewer on the drive? | This is the core access model. Shared drive roles apply to the whole drive; folder-level sharing rules have changed over time. |
| Q3 | In My Drive, when the administrator shares the team folder, does it appear in a member's synced Drive without **Add shortcut to Drive**? Is a shortcut mirrored or only streamed? | Decides the join steps and whether Git works in that folder. |
| Q4 | Who owns files a member creates in an administrator's My Drive folder, and what happens when that member's account is deleted? | In My Drive, files are owned by their creator. Losing them on offboarding would break the archive. |
| Q5 | Does Google Drive for desktop sync a `.git` directory completely, including hidden files, and do repeated commits stay consistent across two devices (`git fsck` clean)? | Git integrity is the riskiest part. |
| Q6 | How does Drive name conflicting copies after simultaneous edits, on macOS and Windows? | The checker must flag them. |
| Q7 | What is the local path on Windows (drive letter, `My Drive`, `Shared drives`, mirror location), and is the account visible anywhere in it? | Path detection and the account check. |
| Q8 | Can the root folder's setting "Editors can share" be turned off so a member cannot re-share or widen access? | Prevents members from changing access. |

Expected outcome to plan for: **Shared drive** if Q2 is yes, because files belong to the organization and survive offboarding. Otherwise **My Drive of a team account** (not a person's), with ownership transfer in the offboarding checklist. Record the final choice in this section.

## Requirements

### Functional

- **FR1.** `ctx init` offers **A Google Drive folder synced by Google Drive for desktop** as a storage choice, with a framed note, and `--provider gdrive` for scripts.
- **FR2.** For `gdrive`, init asks for the Drive folder link (`https://drive.google.com/drive/folders/<id>`, also `/drive/u/<n>/folders/<id>`), detects **My Drive** or **Shared drive** from the local path when it can, and asks otherwise. Flags: `--drive-folder-url`, `--drive-type my-drive|shared-drive`. Optional `--domain` restricts member emails to the organization's Google Workspace domain.
- **FR3.** The manifest stores `storage: { provider: 'gdrive', folder_url, drive_type, domain?, library_root }`. `validateManifest` checks the URL host and path and the `drive_type` value.
- **FR4.** When the selected parent folder already carries the folder slug, init uses it as the library root, as for SharePoint.
- **FR5.** Init and onboard print the Drive sharing steps instead of SharePoint grants:
  - root folder: the team or group gets **Viewer**; turn off "Editors can share" (if Q8 allows);
  - each `members/<handle>`: that member gets **Editor**;
  - `requests/`: the team gets **Editor** if people may ask to join;
  - for the chosen drive type, the steps confirmed in Phase 0.
- **FR6.** The onboard message for a new member names the Drive steps: open the shared folder, add it to their Drive if Phase 0 requires it, make their folder available offline, then run `ctx join` in it.
- **FR7.** `ctx join` for `gdrive`:
  - verifies the account automatically when the path contains `GoogleDrive-<email>`, and stops with a clear message if it differs from the registered account;
  - otherwise asks for confirmation like the OneDrive check, or accepts `--account` in scripts;
  - checks that the zone is stored locally: files present and `.git` readable; a missing zone gives the "make it available offline" instruction.
- **FR8.** `ctx doctor` reports Google Drive in place of OneDrive: the operator-observed `--sync-status` label, and a cloud comparison message that points to Drive **Manage versions** and an independent download.
- **FR9.** The checker flags Google Drive conflict copies, using the naming found in Q6.
- **FR10.** `devicePaths` refuses workspace state inside Google Drive locations: macOS `~/Library/CloudStorage/GoogleDrive-*`, and the Windows Drive letter or mirror folder found in Q7.
- **FR11.** `pathBudget` applies no cloud path limit for `gdrive` (Drive has none documented) and keeps the local limits.
- **FR12.** A new guide `docs/google-drive.md` covers Mac, Windows and VDI like `docs/onedrive.md`: install and sign in, add the team folder, mirror or offline mode, Terminal file access on macOS, finding the path, and troubleshooting. Setup, pilot, troubleshooting and README mention Google Drive where they mention SharePoint.

### Non-functional

- No npm dependencies and no network calls.
- SharePoint and local behavior stays byte-for-byte the same, proven by the existing tests passing unchanged.
- Each requirement has a test that fails without the change.
- Interactive questions keep the current style: framed note, arrow-key choice with a recommended option, and a flag for every question.

## Design

### Storage provider module (shared with the Git plan)

Move storage-specific behavior behind one interface. If `lib/storage/` already exists because the Git plan was implemented first, add `gdrive` to it and skip this step.

```text
lib/storage/index.js       registry: providerFor(manifest or name), list for the init choice
lib/storage/local.js
lib/storage/sharepoint.js  current SharePoint and OneDrive behavior, moved without changes
lib/storage/gdrive.js      this plan
```

Each provider exports:

| Member | Used by | Purpose |
| --- | --- | --- |
| `id`, `label`, `recommended` | init choice | Name and label in the storage list. |
| `questions(ask)` | `bin/ctx.js` `teamSettings` | Asks the provider's settings, returns the `storage` object. Takes the prompt helpers so it stays testable. |
| `validate(storage)` | `model.validateManifest` | Provider-specific validation. |
| `describe(storage)` | summaries | One line for init, team and onboard summaries. |
| `isLibraryRoot(parent, slug, storage)` | `planInit` | Whether the parent folder is the library root. |
| `accessChecklist(manifest)` | init, `--json` | Lines for the administrator. |
| `memberGrant(manifest, member, account)` | onboard | The grant for one new member. |
| `invitation(manifest, member, zone)` | onboard | Steps for the new member. |
| `verifyJoin(context, entry, options)` | join | Returns `{ ok }`, or the lines to confirm, or throws with a fix. |
| `deviceExclusions()` | `devicePaths` | Synced locations that must not hold device state. |
| `cloudPathPrefix(manifest)` | `pathBudget` | Cloud path for the length limit, or none. |
| `doctorChecks(context, options)` | doctor | Sync status and cloud comparison messages. |

`lib/check.js` is copied into every zone and cannot import `lib/storage/`. Keep conflict-copy patterns for all providers in `check.js` itself.

### Path detection

`lib/storage/gdrive.js` exports `detect(localPath)`, returning `{ account, driveType }` or `undefined`:

- macOS: `…/Library/CloudStorage/GoogleDrive-<email>/My Drive/…` gives `my-drive`, and `…/Shared drives/…` gives `shared-drive`. Also handle localized folder names if Phase 0 finds them.
- Windows: the drive letter or mirror folder found in Q7; the account is unknown.

The init storage choice marks Google Drive as recommended when `detect(parent)` succeeds, the same way it marks SharePoint today.

## Phases

### Phase 0: verify Google Drive behavior

Manual, with two Google accounts in one Workspace and two computers, macOS and Windows. Use synthetic data. Answer Q1 to Q8 and record the results in this plan, in the **Decisions** section, with the date and client versions.

Checks:

1. Create the team folder in My Drive and in a Shared drive. Share as in FR5. Account B writes to its own folder and fails to write to A's folder, both in the web and through the desktop client.
2. For each layout, find where the folder appears for B on each computer and whether it is mirrored or streamed.
3. In B's folder run `git init`, then 50 commits with small edits. Sync to the second computer, then run `git fsck --full` and `git log` there.
4. Edit the same file on two offline computers, reconnect, and note the conflict file names.
5. Delete or suspend a test account that created files in a My Drive folder, and note what happens to its files.

**Done when:** every open question has an answer, and the drive type is decided.

### Phase 1: storage provider module

Create `lib/storage/` with `local` and `sharepoint`, and route all call sites in the **How the kit works today** table through it.

**Done when:**
- every existing test passes without changes to its expectations;
- `grep -n "provider ===" lib bin` finds no matches outside `lib/storage/`;
- `ctx init`, `onboard` and `join` print the same text as before for SharePoint and local.

### Phase 2: Google Drive provider

Implement `lib/storage/gdrive.js`, the manifest validation, init questions and flags, the checklist, onboard steps, join verification, doctor messages, device exclusions and path budget (FR1 to FR8, FR10, FR11).

### Phase 3: checker

Add the conflict-copy patterns from Q6 to `lib/check.js` (FR9). This file is part of the standalone checker shipped into zones:

- existing zones get it through `ctx upgrade`;
- add the digests of the previously released `scripts/lib/check.js` to `lib/checker-history.json` if they are not there, so zones without baselines upgrade cleanly.

### Phase 4: documentation

Write `docs/google-drive.md` (FR12). In `docs/setup.md`, `docs/pilot.md`, `docs/troubleshooting.md` and the README, replace "SharePoint only" with "Shared storage only" where a step applies to both providers, and add Google Drive steps where they differ. Add a changelog entry.

## Tests

Add to `test/kit.test.js`. Each test must fail on the code before the change.

- `validateManifest` accepts a valid `gdrive` storage, and rejects a non-Drive host, a missing folder ID and an unknown `drive_type`.
- `ctx init --provider gdrive --drive-folder-url … --drive-type shared-drive --yes` creates the team and prints the Drive sharing steps, not SharePoint ones.
- The interactive init through `CTX_INTERACTIVE=1`, run from a fake path `…/CloudStorage/GoogleDrive-a@example.test/My Drive/team`, shows Google Drive as recommended and detects `my-drive`.
- `ctx onboard` for a `gdrive` team prints the Editor grant for the new member's folder and the Drive steps in the message.
- `ctx join` in a zone under a fake `GoogleDrive-<email>` path succeeds when the email matches the registered account, and fails with a clear message when it differs.
- `devicePaths` rejects state inside a fake `GoogleDrive-*` folder.
- `pathBudget` reports no cloud limit for `gdrive`.
- `checkZone` flags a file named with the Drive conflict pattern from Q6.
- `ctx doctor` for `gdrive` mentions Google Drive, not OneDrive.
- All SharePoint and local tests pass unchanged after Phase 1.

## Definition of done

- Phase 0 answers recorded, and the decisions updated.
- FR1 to FR12 implemented, with tests that fail without the change.
- `node --test` passes, `npm pack --dry-run` includes the new files, and `docs/google-drive.md` is linked from the README and setup guide.
- A two-account pilot on Google Drive is recorded in `docs/acceptance.md`, with the same scenarios as SharePoint.

## Risks

| Risk | Mitigation |
| --- | --- |
| Git corruption through streaming or partial sync | Require local storage for the own zone; `join` and `doctor` check `.git`; Phase 0 check 3. |
| Files lost when a member's account is deleted (My Drive) | Prefer a Shared drive or a team-owned My Drive; add ownership transfer to the offboarding checklist. |
| Members widen access by re-sharing | Turn off "Editors can share" on the root (Q8); `doctor` reminds the administrator to review sharing. |
| Client behavior changes between versions | Record client versions in the acceptance log; re-run Phase 0 checks after major client updates. |
