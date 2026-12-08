# Plan: Git repository per member

**Status:** not started · **Target:** a new storage provider `git` next to `sharepoint` and `local`

## Goal

Let a team keep its context on any Git host, such as GitHub, GitLab, Azure Repos, Bitbucket or a self-hosted server, without file sync:

- **one team repository** holds `manifest.json`, `TEAM.md` and the request inbox. The administrator writes to it, and members read it;
- **one repository per member** holds that member's zone. The member writes to it, and teammates read it;
- each computer has a local team folder with the same layout as today: the team repository clone, the member's own clone under `members/<handle>/`, and read-only clones of teammates;
- teammates see each other's work after a push and a fetch. Write protection is real, because the Git host enforces it.

## Why this provider

- It works on any operating system and on virtual desktops, without Microsoft 365 or Google Workspace.
- The Git host enforces permissions, so peer folders are truly read-only. Today they are read-only only by workspace settings and SharePoint permissions.
- No sync client means no conflict copies and no partial `.git` sync.
- The host keeps a full, signed-in audit of every push.

## Non-goals

- No host APIs in the first version: no repository creation, no permission changes, no pull requests through `gh`, `glab` or `az`. The administrator creates empty repositories and sets access by hand, and the kit prints the steps. Host automation can follow as a later plan.
- No authentication code. The kit uses the system `git` and the user's existing credentials, such as a credential manager or SSH keys.
- No merge workflow between members. Each zone has a single writer.

## How the kit works today

| Area | Location | Relevance |
| --- | --- | --- |
| Manifest validation | `lib/model.js` `validateManifest`, `validateMember` | Provider list and storage fields. |
| Init and onboard | `lib/lifecycle.js` `planInit`, `applyInit`, `planMember`, `applyMember` | Create the team root and zones on a shared synced folder. |
| Join | `lib/lifecycle.js` `inspectJoin`, `applyJoin` | **Refuses a zone with any Git remote** ("The repo has a remote"), runs `git fsck`, sets the Git identity, creates the workspace. |
| Requests | `lib/onboarding.js` `planRequest`, `pendingRequests`; `bin/ctx.js` `requestAccess` | Write `requests/<handle>.json` into the shared team folder. |
| Offboarding | `lib/lifecycle.js` `offboardPlan`, `applyOffboard` | Moves `members/<handle>` to `archive/<handle>` in the shared folder. `lib/takeover.js` then copies records into the successor's zone. |
| Peer reading | `lib/alignment.js` `readPeer`; `lib/git.js` `git`, `repo`, `status` | Read peer working files (`wip`) and history. `git()` already neutralizes hooks, fsmonitor and signature programs from a peer's config. |
| Workspace | `lib/workspace.js` `devicePaths`, `writeWorkspace`, `approvedPeers`, `pathBudget` | Device-local workspace and peer map; cloud path limit for SharePoint. |
| Doctor | `lib/doctor.js` | OneDrive and SharePoint checks. |
| Session skills | `assets/skills/ctx-session-review`, `assets/rules/GIT.md`, `assets/AGENTS.md` | Tell the agent when to commit. They know nothing about push or fetch. |
| Setup copy | `bin/ctx.js` `teamSettings`, `invitation`, `join`, `notes` | SharePoint and OneDrive wording. |

## Decisions

1. **Layout on each computer.** The same paths as today, so search, alignment, findings and archive work unchanged:

   ```text
   <team-folder>/            clone of the team repository
     manifest.json
     TEAM.md
     requests/README.md
     .gitignore              ignores members/ and archive/
     members/
       <me>/                 clone of my repository, read-write
       <peer>/               clone of a teammate's repository, read-only
     archive/
       <former>/             clone of an archived member's repository
   ```

2. **Repository addresses.** The manifest stores the team repository URL and a member URL template with `{handle}`, for example `https://github.com/acme/ctx-{handle}.git`. A member entry may override it with `repo_url`.
3. **Branch.** One branch per repository, `main` by default, stored as `storage.branch`.
4. **Publishing is explicit.** Commits stay local until the member publishes them. `ctx sync` fetches teammates and offers to push the member's own commits. Skills remind the member to publish at the end of a session.
5. **Peer clones are disposable.** The kit may reset a peer clone to the fetched commit, but only when it has no local changes. Otherwise it stops and explains.
6. **Requests leave the team repository alone.** A newcomer cannot write to the team repository, so `ctx join --request` writes a request file outside the team folder and tells the person to send it to the administrator. The administrator approves it with `ctx onboard --request-file FILE`.
7. **Network goes only through `git`.** The kit runs `git clone`, `git fetch`, `git push` and `git ls-remote`, and makes no other network calls. The README security section changes from "no network calls" to "no network calls except the Git commands you run with `ctx join` and `ctx sync`".

## Open questions (answer in Phase 0)

| # | Question | Why it matters |
| --- | --- | --- |
| Q1 | On each target host (GitHub organization, GitLab group, Azure DevOps project), how do you give a team read access to many repositories and one person write access to one? Is there a way without per-repository settings, such as teams, groups or project-level roles? | The administrator checklist and its effort. |
| Q2 | Can each host block force-push and branch deletion on `main` for the member, so history cannot be rewritten? | Evidence in findings cites commit SHAs that must not disappear. |
| Q3 | How can `ctx join` check write access before the first push? Candidates: `git push --dry-run`, host-specific checks, or reporting the result of the first push. | Join should fail early with a clear message. |
| Q4 | Does cloning with hooks, filters and LFS disabled (`-c core.hooksPath=…`, `-c filter.lfs.smudge=`, `-c filter.lfs.process=`, `-c filter.lfs.required=false`, no submodules) leave a peer clone fully readable for the kit? | A teammate's repository is untrusted input on the reader's computer. |
| Q5 | How should alignment present a peer whose last fetch is old? What is a sensible staleness threshold? | Without file sync, peer notes may be out of date. |

## Requirements

### Functional

- **FR1.** `ctx init` offers **Git repositories, one per member**, with a framed note, and `--provider git` for scripts. Questions and flags:
  - team repository URL: `--team-repo URL`;
  - member repository URL template containing `{handle}`: `--member-repo URL`;
  - branch, default `main`: `--branch NAME`.

  Init checks with `git ls-remote` that the team repository exists, is reachable and is empty.
- **FR2.** The manifest stores `storage: { provider: 'git', team_repo, member_repo, branch }`. Members may carry an optional `repo_url`. `validateManifest` checks the URLs: `https://`, `ssh://` or `git@host:path` form, and the template must contain `{handle}`.
- **FR3.** `ctx init` creates the local team folder and writes `manifest.json`, `TEAM.md`, `requests/README.md` and a `.gitignore` that ignores `members/` and `archive/`. It commits and pushes them to the team repository. If the administrator is also a member, init creates the administrator's zone, commits it and pushes it to the administrator's repository.
- **FR4.** `ctx onboard`, for each new member:
  1. checks that the member's repository exists and is empty;
  2. creates the zone locally under `members/<handle>`, initializes Git with the starter files, commits as the administrator and pushes to the member's repository;
  3. adds the member to the manifest, then commits and pushes the team repository;
  4. prints the access steps (FR10) and the message for the new member, which contains one command: `ctx join --team-repo <url>`.

  The administrator's local clone of the new zone then becomes an ordinary read-only peer clone.
- **FR5.** `ctx join` for `git`:
  - run in an empty folder with `--team-repo URL`, or interactively after asking for it: clones the team repository and shows **Who are you?** as today;
  - clones the member's own repository into `members/<handle>` and every active teammate's repository with the peer-clone safety settings (FR9);
  - sets the Git identity as today;
  - replaces the "repo has a remote" refusal: it allows exactly one remote, `origin`, whose URL equals the manifest URL for that member, and refuses any other;
  - checks write access as decided in Q3;
  - creates the workspace and opens VS Code, as today;
  - run again later, it adds clones for teammates who joined since and refreshes the peer map.
- **FR6.** New command `ctx sync`, run from the member's zone or the team folder:
  - fetches the team repository and fast-forwards it; it stops if the local copy has diverged;
  - fetches each teammate's repository and moves the clone to the fetched commit, but only when the clone is clean. A dirty clone is reported and left alone;
  - clones teammates who are new in the manifest, and moves the clones of archived members to `archive/`;
  - reports the member's own repository ahead or behind and, after confirmation (`--yes` in scripts), pushes the member's commits. It never pushes uncommitted work;
  - prints a short summary: what changed for each teammate since the last sync, and whether the member's own commits are published.
- **FR7.** Alignment and search keep working unchanged on the clones. Alignment adds the time of the last fetch per peer and warns when it is older than the threshold from Q5. Peer `wip` versions no longer appear for this provider, because a clone has no unpublished edits. The output says "published" instead of "saved working text" where that wording appears.
- **FR8.** Requests:
  - `ctx join --request` (or **I am not on the list**) asks the same questions as today and writes `<handle>.ctx-request.json` in the current folder, outside any repository;
  - it prints that the person should send this file to the administrator;
  - `ctx onboard --request-file FILE` validates the file with the existing request rules (`memberEntry`, control characters, taken handles) and continues as FR4.
- **FR9.** Peer clone safety. Every clone, fetch and reset of a teammate's repository:
  - disables hooks, fsmonitor, filters and LFS smudge;
  - skips submodules;
  - never runs `git config` values from the peer repository that execute programs;
  - uses the `git()` helper's protections and extends it where clone and fetch need it.
- **FR10.** Access checklist printed by init and onboard, with the exact repository URLs:
  - team repository: administrator write, team read;
  - each member repository: that member write, team read, administrator admin;
  - on `main`: block force-push and deletion (Q2).
- **FR11.** Offboarding:
  - `ctx offboard` records the archive in the manifest and pushes the team repository;
  - it moves the local clone to `archive/<handle>`;
  - it prints the host steps: remove the member's write access, archive the repository read-only, keep the team's read access.

  Other members' `ctx sync` moves their clones to `archive/`.
- **FR12.** `ctx doctor` for `git` replaces the OneDrive and SharePoint checks. It checks that:
  - remotes match the manifest;
  - the team repository is not diverged;
  - the member's own commits are published, and how many are not;
  - the last fetch per peer is recent;
  - peer clones are clean;
  - `git fsck` passes.
- **FR13.** Skills and rules:
  - `ctx-session-review` runs `ctx sync` when a session starts, and at the end offers to publish after committing;
  - `assets/rules/GIT.md` explains publishing;
  - `assets/AGENTS.md` mentions that peer notes are as of the last sync.

  Interactive question notes in `bin/ctx.js` explain repositories and publishing in plain words.
- **FR14.** Documentation: a new guide `docs/git-hosting.md` covers creating the repositories, access settings for GitHub, GitLab and Azure DevOps (Q1, Q2), credentials (credential manager or SSH), joining and daily sync. Setup, daily work, commands, troubleshooting and README cover the new provider.

### Non-functional

- No npm dependencies. Network access only through `git` subprocesses.
- SharePoint, Google Drive (if present) and local behavior unchanged; existing tests pass without changes to their expectations.
- Every requirement has a test that fails without the change. Tests use local bare repositories (`git init --bare`) as the "host", so they need no network.
- Interactive questions follow the current style, and every question has a flag.

## Design

### Storage provider module (shared with the Google Drive plan)

Move storage-specific behavior behind one interface in `lib/storage/`. If it already exists because the Google Drive plan was implemented first, add `git` to it. The interface is described in [the Google Drive plan](google-drive-provider.md#storage-provider-module-shared-with-the-git-plan): `questions`, `validate`, `describe`, `accessChecklist`, `memberGrant`, `invitation`, `verifyJoin`, `deviceExclusions`, `cloudPathPrefix`, `doctorChecks`.

The `git` provider adds hooks that the file-sync providers do not need. They are no-ops for those providers:

| Member | Used by | Purpose |
| --- | --- | --- |
| `afterInit(plan)` | init | Commit and push the team repository and the administrator's zone. |
| `afterMemberAdded(root, manifest, group)` | onboard | Push the new zone and the manifest. |
| `materialize(root, manifest, handle, options)` | join | Clone the team, own and peer repositories. |
| `sync(context, options)` | `ctx sync` | Fetch, fast-forward, report, push. |
| `afterOffboard(root, manifest, plan)` | offboard | Push the manifest; print host steps. |

New module `lib/remote.js` wraps the network Git operations (`lsRemote`, `clonePeer`, `cloneOwn`, `fetch`, `fastForward`, `resetPeer`, `push`, `aheadBehind`). It builds on `lib/git.js` and applies the FR9 settings.

### Manifest example

```json
{
  "storage": {
    "provider": "git",
    "team_repo": "https://github.com/acme/ctx-team.git",
    "member_repo": "https://github.com/acme/ctx-{handle}.git",
    "branch": "main"
  }
}
```

### Peer freshness

Store the last successful fetch time per peer in the device-local state next to `peers.json` (`lib/workspace.js` `devicePaths`), not in the zone, so it never syncs or commits.

## Phases

### Phase 0: verify hosts

For GitHub, GitLab and Azure DevOps, using test organizations and two accounts: answer Q1 to Q3 and record the exact settings and screenshots of the menu paths. Test Q4 with a local repository that contains a hook, an LFS filter and a submodule. Record the answers in **Decisions**.

### Phase 1: storage provider module

As in the Google Drive plan. **Done when:**
- all existing tests pass unchanged;
- no `provider ===` checks remain outside `lib/storage/`.

### Phase 2: remote operations and peer safety

Implement `lib/remote.js` and FR9, with tests against local bare repositories, including a malicious peer repository with a hook, a filter, an LFS attribute and a submodule.

### Phase 3: init, onboard and join

FR1 to FR5 and FR10, with the `CTX_INTERACTIVE` wizard tests and flag tests.

### Phase 4: sync, alignment freshness and requests

FR6 to FR8, including the dirty-peer refusal and the request file round trip.

### Phase 5: offboarding and doctor

FR11 and FR12.

### Phase 6: skills, rules and documentation

FR13 and FR14. Add a changelog entry, and update the README security and limitations sections.

## Tests

All tests use bare repositories in the test sandbox as the Git host.

- `validateManifest` accepts the three URL forms and rejects a template without `{handle}`.
- `ctx init --provider git --team-repo … --member-repo … --yes`:
  - pushes `manifest.json`, `TEAM.md`, `requests/README.md` and `.gitignore` to the team repository;
  - with an administrator member, also pushes the administrator's zone;
  - fails clearly when the team repository is not empty.
- `ctx onboard --display-name … --email … --role … --yes` pushes the new zone and the updated manifest, and prints the access steps with both URLs.
- `ctx join --team-repo … --handle anna --yes` in an empty folder:
  - creates the layout from Decision 1, with the own clone and one peer clone;
  - sets the Git identity;
  - writes the workspace;
  - fails for a zone whose `origin` points elsewhere.
- `ctx sync`:
  - fast-forwards a peer after the peer pushes;
  - refuses to reset a peer clone with local edits;
  - clones a newly onboarded member;
  - moves an archived member's clone to `archive/`;
  - pushes own commits only with confirmation;
  - never pushes uncommitted changes.
- A peer repository with a hook, an LFS filter attribute and a submodule is cloned and synced without running the hook or the filter, and without fetching the submodule.
- Alignment on clones reports peers with their fetch time and warns when stale; no `wip` entries appear for the `git` provider.
- The request file round trip: `ctx join --request` writes the file, `ctx onboard --request-file` adds the member, and a tampered file (control characters, mismatched handle) is rejected.
- `ctx doctor` reports unpublished commits and a stale fetch.
- All existing SharePoint and local tests pass unchanged after Phase 1.

## Definition of done

- Phase 0 answers recorded, and the decisions updated.
- FR1 to FR14 implemented, with tests that fail without the change.
- `node --test` passes, and `npm pack --dry-run` includes `docs/git-hosting.md`.
- A two-account pilot on at least one real host is recorded in `docs/acceptance.md`, including a denied push to a teammate's repository.

## Risks

| Risk | Mitigation |
| --- | --- |
| Members forget to publish, so teammates see old notes | `ctx sync` at session start and end through the session skill; doctor and alignment show unpublished and stale state. |
| A malicious or careless peer repository runs code on readers' computers | FR9 settings on every clone, fetch and reset; dedicated tests with a hostile repository. |
| History rewritten by force-push breaks finding evidence | Branch protection on `main` (Q2); doctor warns when a peer's previous HEAD is no longer an ancestor of the fetched HEAD. |
| Many repositories are tedious to set up by hand | Host groups or teams for read access (Q1); a later plan can automate creation with `gh`, `glab` or `az`. |
| Credentials prompts in non-interactive runs | `GIT_TERMINAL_PROMPT=0` is already set in `lib/git.js`; errors tell the user to sign in with their credential manager or SSH. |
