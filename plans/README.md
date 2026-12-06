# Implementation plans

Plans for work that is designed but not finished. Each plan is written so that a coding agent can implement it without this conversation: it names the files to change, the requirements, the phases, the tests and the definition of done.

| Plan | Status | Summary |
| --- | --- | --- |
| [Google Drive storage](google-drive-provider.md) | Not started | A team folder in Google Drive, synced by Google Drive for desktop. The same model as SharePoint and OneDrive. |
| [Git repository per member](git-repo-per-member.md) | Not started | Each member's zone is a repository on a Git host. Teammates read through `git fetch` instead of file sync. |
| [Confidential folder](confidential-folder.md) | Not started | An optional folder per member inside the team library that no teammate can read or write. Permissions come from SharePoint; the kit creates it, checks for leaks and keeps its content out of every shared read. |
| [Domain wiki](domain-wiki.md) | Built in 1.0.0-beta.5; pilot and Phase 5 open | An optional team wiki in the style of Andrej Karpathy's LLM Wiki. Curators' agents build it from documents and links, and every member's agent reads it. |

The two storage plans start with the same refactor: moving storage-specific code into one provider module (Phase 1). Whichever plan is implemented first does it; the second one reuses it. The confidential folder and domain wiki plans do not depend on it: if the provider module exists when they are built, their SharePoint steps go there.

Before starting a plan:

1. Confirm the SharePoint and OneDrive flow is verified in a pilot. The new providers copy its behavior.
2. Read the plan's **Decisions** and **Open questions**. Run its Phase 0 checks and record the answers in the plan before writing code.
3. Follow [CONTRIBUTING.md](../CONTRIBUTING.md): no npm dependencies, a test that fails without each change, docs and changelog for every visible change.

This folder is not part of the npm package.
