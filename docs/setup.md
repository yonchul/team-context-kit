# Set up a team

This guide covers every setup role: the administrator who creates the team and adds people, and each member who connects their computer. [Install the kit](../README.md#install) first.

- [Create a team](#create-a-team)
- [Add a teammate](#add-a-teammate)
- [Join the team](#join-the-team)
- [Ask to join](#ask-to-join)
- [Change team settings](#change-team-settings)
- [Try everything on one laptop](#try-everything-on-one-laptop)
- [Scripts and agents](#scripts-and-agents)

There is one command per role. Each command asks plain questions and shows a framed note above each one that explains what the answer is for. If an answer is wrong, it explains why and asks again. It shows a summary and changes nothing until you confirm. In a terminal, pick options with the arrow keys and Enter; recommended options are labeled and preselected. Nobody edits JSON.

| Who | Command | When |
| --- | --- | --- |
| Administrator | `ctx init` | Once, to create the team folder. |
| Administrator | `ctx onboard` | Whenever someone joins the team, or to answer access requests. |
| Administrator | `ctx team` | Whenever features, releases, the task tracker, decision owners or approved assistants change. |
| Every member | `ctx join` | Once per computer, and again after a teammate joins. |

## Create a team

*Administrator, once.*

1. **SharePoint only:** create a dedicated document library on the team site, give the project group Read, and sync the library with OneDrive. [SharePoint setup checklist](pilot.md#establish-the-library) · [Connect OneDrive on Mac, Windows or VDI](onedrive.md)
2. Open a terminal in the folder where the team folder should go: the synced library for SharePoint, or any folder for a local test.

   ```sh
   cd "/path/to/synced/library"
   ```

3. Run:

   ```sh
   ctx init
   ```

4. Answer the questions:

   | Question | What to enter |
   | --- | --- |
   | Team or project name | Any name, such as `Acme Billing`. The folder gets a short ASCII version, such as `acme-billing`. |
   | Where should the team folder go? | Press Enter for the current folder. |
   | Where will the team keep its context? | **SharePoint** for a real team, **Only this computer** for a test. |
   | Library address and tenant | SharePoint only. Copy the library address from the browser; the tenant is suggested from it. |
   | Features | The product areas the team works on, such as `export, invoices`. Every note is tagged with one, so notes on the same feature are compared. |
   | Releases | The deliveries, such as `r1, r2` or `mvp`. A requirement for r1 is then not taken as a conflict with one for r2. |
   | Task tracker | Azure DevOps (`AB#123`), Jira (`PROJ-123`), GitHub Issues (`#123`) or none. Notes may then link to any task number in that format. |
   | AI assistants | Mark with Space and confirm with Enter. The list goes into `TEAM.md` for everyone's information. |
   | Are you a member of this team too? | Yes if you also keep notes. Then enter your name, work email, role and the short name of your folder. |

   Press Enter to skip features and releases; you can add them later with `ctx team`.

5. Check the summary and press Enter. The kit creates:

   ```text
   acme-billing/
     manifest.json   team settings: members, glossary, decision owners
     TEAM.md         team rules for people and agents
     members/        one personal folder per member
     requests/       requests from people who ask to join
   ```

6. **SharePoint only:** follow the permission steps the kit prints.
7. If you are a member, connect yourself: see [Join the team](#join-the-team).

Running init again for the same team only adds missing files and keeps existing records.

## Add a teammate

*Administrator, for each new person.*

1. Open a terminal in the team folder and run:

   ```sh
   cd "/path/to/acme-billing"
   ctx onboard
   ```

2. Press Enter at **Add a teammate?** and answer the questions: full name, work email, role, and the short name of their folder. Press Enter to accept the suggested short name.
3. Check the summary and press Enter. The kit creates `members/<short-name>/`.
4. **SharePoint only:** open `members/<short-name>` in SharePoint, choose **Manage access**, stop inheriting permissions, keep the project group Read and give the new person **Contribute**. The kit prints this step with the exact account. Do not skip it: the kit cannot set SharePoint permissions, and without Contribute the person can read but cannot save anything, even in their own folder.
5. Send the person the message the kit prints. It tells them which folder to open and to run `ctx join`.
6. Answer **Add another teammate?** with `y` to continue or `n` to finish.

After the new person joins, every existing member runs `ctx join` once more in their own folder, so their agent can read the new folder.

## Join the team

*Every member, once per computer.*

1. [Install the kit](../README.md#install).
2. **SharePoint only:** sign in to OneDrive with your work account and sync the team library. Right-click your folder `members/<your-short-name>`, choose **Always keep on this device**, and wait until OneDrive shows **Up to date**. Step-by-step for a corporate Mac, Windows and VDI: [Connect OneDrive](onedrive.md).
3. Open a terminal in your folder and run:

   ```sh
   cd "/path/to/acme-billing/members/<your-short-name>"
   ctx join
   ```

   You can also run `ctx join` in the team folder and pick your name from the list. The kit suggests the person whose email matches the Git email on this computer.

4. **SharePoint only:** confirm that OneDrive is signed in with the account and organization the kit shows.
5. Press Enter at **Set up Git and your VS Code workspace?** and at **Save the starter files as your first commit?**.
6. VS Code opens your workspace. **My Context** is your folder, which you edit. **Team** shows your teammates' folders, which are read-only.
7. In Copilot Chat, start a new chat and paste the first prompt. The kit has already copied it to the clipboard on macOS and Windows, and also prints it in the terminal.

Run `ctx join` again after a teammate joins or when you move to a new computer. It keeps your notes and history.

## Ask to join

*A person who is not on the team yet.*

1. [Install the kit](../README.md#install). For SharePoint, sync the team library.
2. Open a terminal in the team folder and run `ctx join`.
3. At **Who are you?** pick **I am not on the list**. Enter your name, work email and role, then press Enter to send the request.
4. Tell the administrator. They run `ctx onboard` and pick **Approve**, **Decline** or **Decide later** for each request.
5. Once approved, follow [Join the team](#join-the-team) from step 2.

For SharePoint, the administrator gives the project group Contribute on `requests/` so people can ask, and checks in SharePoint who created a request file before approving it. A malformed request, or one whose short name is already taken, is shown with the problem and is never approved.

## Change team settings

*Administrator.* Run `ctx team` in the team folder and pick what to change:

- **Add features or releases.** New glossary keys for notes.
- **Link notes to a task tracker.** Another task number format.
- **Set who decides a topic.** For example, `export-r1`: the member who approves it, what they may approve, and where the decision is recorded. Decision owners must already be members.
- **Add approved AI assistants.**

Each change is shown before it is saved. Members see it after sync.

## Try everything on one laptop

Without SharePoint you can play every role on one computer:

1. Run `ctx init` in an empty folder, choose **Only this computer**, and add yourself as a member.
2. Run `ctx onboard` in the team folder and add an invented colleague, such as Anna with `anna@example.com`.
3. Run `ctx join` in your folder `members/<you>` and then in `members/anna`. Each opens its own VS Code window, and your folder is read-only in Anna's window.
4. To test a request, run `ctx join` in the team folder, pick **I am not on the list**, and approve the request with `ctx onboard`.

On one laptop all folders belong to one user, so only the workspace keeps peers read-only. Real write protection between people needs the SharePoint pilot with two accounts.

## Scripts and agents

Every question also has a flag. Without a terminal, the commands never wait for input: a missing required flag is an error, and changes are applied only with `--yes`. Add `--json` for machine-readable output. The full list is in `ctx --help` and the [command reference](commands.md).

```sh
ctx init --name "Acme Billing" --parent ~/ProjectContext --provider local \
  --feature export --release r1 --work-item-format azure-devops --ai-client "GitHub Copilot" \
  --display-name "Ben" --email ben@acme.test --role "Product Owner" --yes
ctx onboard --root ~/ProjectContext/acme-billing \
  --display-name "Anna Kovalenko" --email anna@acme.test --role "Business Analyst" --yes
ctx join --root ~/ProjectContext/acme-billing --handle anna --initial-commit --yes
```

For SharePoint, `ctx join` also needs `--account` and `--tenant`, which must match the registered account and the team's tenant. `ctx onboard --approve HANDLE` and `--decline HANDLE` answer requests, and `ctx team` takes `--feature`, `--release`, `--work-item-format`, `--ai-client`, and `--scope` with `--responsible`, `--delegation` and `--canonical-source`. Earlier config and roster files still work with `ctx init --config FILE --roster FILE` and `ctx member add --member FILE`. [SharePoint config example](../fixtures/sharepoint.example.json)

More details:

- The work email is stored in the member's own folder (`.ctx-zone.json`), so join needs no roster file. Teammates can read it. The shared `manifest.json` keeps only the short name, display name and roles.
- If the library root already carries the folder name, init uses it directly. Pass `--folder-slug` to choose another folder name.
- The workspace and peer map are stored outside the library, in `~/.team-context-kit`. When you pass `--state`, set `CTX_STATE_DIR` to the same folder for later sessions.
- Before onboarding the whole team, run the two-account read and write checks and record which agent customizations loaded. Use the [pilot guide](pilot.md#verify-the-device-and-copilot) and the [acceptance log](acceptance.md).
