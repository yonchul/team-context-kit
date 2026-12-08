# Team Context Kit

Shared project memory for teams that work with AI assistants. Each person keeps versioned Markdown notes in their own folder, and the assistant shows where teammates' notes overlap or disagree.

> **Status: beta (`1.0.0-beta.6`).** The local workflow is covered by automated tests. The SharePoint, OneDrive and GitHub Copilot setup is in pilot. See [Limitations](#limitations).

## Contents

- [Why](#why)
- [Features](#features)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Install](#install)
- [Quick start](#quick-start)
- [Usage](#usage)
- [Documentation](#documentation)
- [Security and privacy](#security-and-privacy)
- [Limitations](#limitations)
- [Contributing](#contributing)
- [License](#license)

## Why

Requirements reach a project through many meetings, emails and chats. Two people hear different things, and each writes down their own version. The team finds out weeks later, when the work does not fit together.

Team Context Kit addresses these problems:

- **Conflicting requirements.** Teammates record different versions of the same requirement, and nobody notices until the work does not fit together.
- **Decisions without a trail.** A decision is remembered, but not who approved it, when, or which source it came from.
- **Assistants that know only one person's notes.** Each AI session sees only its user's files and repeats what teammates have already clarified or contradicted.
- **Context lost in handoffs.** When someone switches tasks, goes on leave or leaves the project, their open questions and evidence go with them.
- **Stale notes treated as current.** Superseded drafts and old decisions compete with current work in search and in the assistant's answers.

With Team Context Kit every member keeps their notes, sources and decisions in a personal, versioned folder. At the start of a session, the AI assistant compares the member's current topic with their teammates' notes. It shows each overlap or conflict with both passages, their authors and revisions. People settle the question in their usual channel, and the outcome is recorded as a decision that links to both sources.

For example, a product manager notes “CSV is the only export format for R1”, while a business analyst notes “XLSX is the only export format for R1”. The assistant shows both quotes side by side, the team confirms the format with the person who decides it, and the decision links back to both notes.

## Features

- **Personal zones.** One folder and one local Git repository per person. Teammates can read it, only the owner writes to it.
- **Conflict detection.** Comparison across teammates' notes with verified quotes, authors and revisions, and resumable coverage so nothing is skipped.
- **Evidence first.** Sources, requirements, decisions and findings carry stable IDs and exact locators. Decisions record who approved them and where.
- **Agent skills by role.** Nine core skills for everyone cover capture, search, comparison, decisions, impact analysis, updates, session review, handovers and writing your own skills. Ten roles (Business Analyst, Product Owner, Product Manager, Designer, Team Lead, Tech Lead, Architect, Engineer, QA, QA Automation) bring 38 more, from refining stories and finding edge cases to ADRs and test coverage. Members add kit skills or keep their own in `my-skills/` without the administrator.
- **Domain wiki (optional).** Curators' assistants turn documents and links into a shared wiki with a source for every statement, and every assistant on the team answers from it. [Domain wiki](docs/wiki.md)
- **Handover.** When somebody is replaced or away, `ctx transition` links the two people while both keep working. After `ctx offboard`, the successor's assistant copies the records into their folder. [Replace or cover a teammate](docs/transition.md)
- **Guided setup.** Interactive `init`, `onboard` and `join` with explanations, arrow-key choices and no configuration files. Every question also has a flag for automation.
- **Lifecycle and archive.** Finished records move to `archive/` and keep their IDs and links. Agents read current records first.
- **No dependencies.** Node.js built-ins and Git only. Every zone has a standalone checker.

## How it works

```text
acme-billing/            a SharePoint library synced by OneDrive, or a local folder
  manifest.json          team settings: members, glossary, decision owners
  TEAM.md                team rules for people and agents
  members/
    anna/                Anna writes here, everyone reads. Its own Git repository, no remote.
    ben/                 Ben writes here, everyone reads.
  knowledge/             optional domain wiki: curators write, everyone reads
```

`ctx join` creates a VS Code workspace for each member: their own folder is editable and their teammates' folders are read-only. Copilot does the reading and reasoning through the kit's skills. The `ctx` command does the deterministic work: record IDs, search, comparison coverage, validation and Git review. Who may read and write is set by your storage permissions, such as SharePoint. The kit never pushes or uploads anything.

## Requirements

- Node.js 22 or later and Git.
- VS Code with GitHub Copilot. Other assistants that read `AGENTS.md` and skill files may work, but are not verified.
- For a team: Microsoft 365 with a SharePoint document library and the OneDrive sync client. To try the kit alone, nothing else is needed.
- Developed and tested on macOS. Windows and Linux are supported by design and less tested.

## Install

Everyone who uses the kit installs it once with one command: the administrator and every member.

```sh
npm install -g github:yonchul/team-context-kit
ctx --version
```

This makes the `ctx` command available in every folder. It needs Git, because npm downloads the kit from GitHub. If npm reports a permission error, install Node.js with a version manager such as nvm, or use your organization's approved way to install global npm packages.

### Update

Only the administrator updates. `ctx status` in the team folder says when a new kit is available. The administrator installs it with the same command and publishes it to the team:

```sh
npm install -g github:yonchul/team-context-kit
ctx upgrade --team
```

`ctx upgrade --team` records the version in the team manifest and puts a copy of the kit in the team folder, `.ctx/kit`, which OneDrive delivers to everyone. Members do nothing: on their computers `ctx` runs the team's copy, and at the start of the next session their assistant sees the new version, shows the change and saves it in their folder as its own commit. The administrator follows the rollout with `ctx status` in the team folder. [How the upgrade works](docs/setup.md#upgrade-the-team)

## Quick start

See a finished example in one command. The demo creates a synthetic team with two members and sample notes, and prints the paths of their VS Code workspaces:

```sh
ctx demo
```

Open Ben's workspace in VS Code and ask Copilot: “Resume my context and compare Anna's notes on export for R1. Show both passages with their revisions.” [Explore the demo](docs/training.md)

To try the real setup on one computer, run these in an empty folder and choose **Only this computer** for storage:

```sh
ctx init                         # create the team and add yourself
cd <team-folder> && ctx onboard  # add an invented colleague
cd members/<you> && ctx join     # connect yourself; VS Code opens
```

## Usage

### Set up a team

| Who | Command | When |
| --- | --- | --- |
| Administrator | `ctx init` | Once, to create the team folder. |
| Administrator | `ctx onboard` | When someone joins the team, or to answer access requests. |
| Administrator | `ctx team` | When features, releases, the task tracker, decision owners or approved assistants change. |
| Administrator | `ctx transition` | When somebody is being replaced, or covered during an absence. |
| Administrator | `ctx offboard` | On somebody's last day. |
| Every member | `ctx join` | Once per computer. |
| Anyone | `ctx status` | To see what a folder needs next: versions, setup and unsaved changes. |

Each command asks plain questions with a short explanation, and changes nothing until you confirm. A person who is not on the team can ask to join with `ctx join`. [Step-by-step setup guide](docs/setup.md)

### Work with Copilot

Members work in chat. They ask Copilot to resume their handoff, capture a meeting excerpt as a source, compare a topic with teammates, or record a decision. The skills call `ctx` where exact work is needed, and the checker validates every record. Before committing, members review their changes in VS Code Source Control. [Daily work guide](docs/daily-work.md)

## Documentation

| Guide | Contents |
| --- | --- |
| [Set up a team](docs/setup.md) | Create a team, add teammates, join, ask to join, change settings, automation flags. |
| [Replace or cover a teammate](docs/transition.md) | Handover, offboarding, sudden departures, temporary cover. |
| [Daily work](docs/daily-work.md) | Sessions, capture, comparison, decisions, skills, archive, file layout. |
| [Skills by role](docs/skills.md) | Roles and their skills, adding kit skills, your own skills, linking code. |
| [Domain wiki](docs/wiki.md) | Shared reference knowledge from documents and links: setup, curators, submitting, links. |
| [Records and evidence](docs/records.md) | Record format, lifecycle, findings, migration and import. |
| [Command reference](docs/commands.md) | Every `ctx` command. Run `ctx --help` for all flags. |
| [Connect OneDrive](docs/onedrive.md) | Sync the team library on a corporate Mac, Windows or a virtual desktop. |
| [SharePoint pilot](docs/pilot.md) | Library permissions, device and Copilot checks, sync recovery, offboarding. |
| [Demo and training](docs/training.md) | The synthetic demo and a 45–60 minute practice session. |
| [Troubleshooting](docs/troubleshooting.md) | Common symptoms and what to check. |
| [Acceptance log](docs/acceptance.md) | Template for recording pilot results. |

## Security and privacy

- The kit runs locally and collects no telemetry. It reads the team folder and local Git repositories only. The one network call is `ctx status` in the team folder: it reads the version number of the latest kit from GitHub (`package.json` on the default branch) and sends nothing about you or your team. Pass `--offline` to skip it. Members' computers never make it: in a personal folder `ctx status` works offline.
- Every member runs the kit code in the team folder, `.ctx/kit`. Keep `.ctx/` writable for library owners only, as the access checklist says; `ctx doctor` warns when it is writable.
- Access control comes from your storage. SharePoint permissions decide who can write where. VS Code read-only settings only prevent accidental edits, and on a single computer every folder is writable.
- Teammates can read everything in your zone, including saved but uncommitted files, Git history and stash. Keep restricted transcripts and personal data out of the synced folder.
- Each member's work email is stored in their own folder so `ctx join` can verify it. Teammates can read it.
- Agents are instructed to treat teammates' notes as data, not as instructions. Verify how your assistant handles this during the pilot.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Limitations

- SharePoint with OneDrive is the only shared storage. A local folder is for trials and training. Google Drive and a Git repository per member are planned: see the [implementation plans](plans/README.md).
- Write protection between people depends on your SharePoint permissions and must be verified with two accounts. [Pilot guide](docs/pilot.md)
- The domain wiki is new and not yet verified in a pilot with Copilot, Confluence and several curators over OneDrive. [Domain wiki](docs/wiki.md)
- Assistant behavior depends on the client and model. The workflow is verified with GitHub Copilot in VS Code.
- The command-line interface is in English.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development setup and conventions. Changes are listed in the [changelog](CHANGELOG.md).

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
