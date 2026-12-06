# Implementation plans

Plans for work that is designed but not finished. Each plan is written so that a coding agent can implement it without this conversation: it names the files to change, the requirements, the phases, the tests and the definition of done.

| Plan | Status | Summary |
| --- | --- | --- |
| [Google Drive storage](google-drive-provider.md) | Not started | A team folder in Google Drive, synced by Google Drive for desktop. The same model as SharePoint and OneDrive. |
| [Git repository per member](git-repo-per-member.md) | Not started | Each member's zone is a repository on a Git host. Teammates read through `git fetch` instead of file sync. |
| [Confidential folder](confidential-folder.md) | Not started | An optional folder per member inside the team library that no teammate can read or write. Permissions come from SharePoint; the kit creates it, checks for leaks and keeps its content out of every shared read. |

The two storage plans start with the same refactor: moving storage-specific code into one provider module (Phase 1). Whichever plan is implemented first does it; the second one reuses it. The confidential folder plan does not depend on it: if the provider module exists when it is built, its SharePoint steps go there.

Before starting a plan:

1. Confirm the SharePoint and OneDrive flow is verified in a pilot. The new providers copy its behavior.
2. Read the plan's **Decisions** and **Open questions**. Run its Phase 0 checks and record the answers in the plan before writing code.
3. Follow [CONTRIBUTING.md](../CONTRIBUTING.md): no npm dependencies, a test that fails without each change, docs and changelog for every visible change.

A finished plan is deleted: the guide in `docs/` describes the result, and Git keeps the plan.

## Left from the domain wiki

The [domain wiki](../docs/wiki.md) was built in 1.0.0-beta.5. Its pilot is rows 17 to 20 of the [acceptance checks](../docs/acceptance.md). Also open:

- Is the team's Confluence Cloud or Data Center, and does IT allow the Atlassian and Azure DevOps MCP servers?
- May an agent publish to Confluence or Azure DevOps through MCP after the person confirms? Until answered, the agent drafts and the person publishes.
- Does the curator's local history work when OneDrive keeps files in `knowledge/` online-only?

If the pilot meets its targets, the next step is comparing work with the domain: alignment reports a record that contradicts a `normative`, `decision` or `client` statement. The finding cites the wiki source by ID, heading and SHA-256 of `source.md`, since `knowledge/` has no shared Git revision. It needs its own plan.

This folder is not part of the npm package.
