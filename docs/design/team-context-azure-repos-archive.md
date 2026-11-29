# Historical appendix: Previous Azure Repos design

This earlier design is retained as a reference for Git, Azure access controls, and MCP. The shared approval zone, its pull requests, and its acceptance criteria were withdrawn from the product requirements. See the [Team project context plan](team-context-implementation-plan.md) for the current scenarios. The kit generator and current acceptance process exclude this archive.

### G1. What the team receives

The administrator clones the kit, runs `context init`, selects storage and sources, and supplies a roster and approval rules. The team receives personal work zones, a shared directory of owners, and a protected zone for current agreements. Each person opens their zone in their usual agent and can ask “Process this meeting in the context of my current work” to get sources, proposed changes, open questions, and the appropriate person to ask.

**The proposed Git profile uses Azure DevOps Services, a private Azure Repo per member, one shared repo, and a read-only MCP connection for search.** A separate private Azure DevOps project simplifies isolation from Contributors in the development project. Work Items, Wiki, and code can remain in an existing project. Where a separate project cannot be created, host the context repos in the existing project after checking inherited permissions. Configure the provider, client, team structure, and decision domains.

**CLI and skill.** The skill gathers answers, explains the plan, and invokes the same operations as the CLI. The CLI deterministically computes changes, applies permissions, verifies results, and recovers from failures. Members use their agent for daily work. The proposed pilot uses Node.js or TypeScript and Git because the original bootstrap already includes a Node.js checker. Successful search tests in G8 allow the pilot to start without a separate server or vector database.

### G2. What comes from personal CBRE Context

| Bootstrap section | Inherited by every member | What the team kit adds or clarifies |
| --- | --- | --- |
| §§1–5. Inputs, layout, and access | Identical layout across roles, `AGENTS.md`, rules, templates, registers, INDEX, PROJECT, STATE, HANDOFF, and OPEN-QUESTIONS | Generate personal values from the manifest, verify identity on first join, and distinguish logical path and physical repo. |
| §§6–8. Records and provenance | English saved records, a chat language of choice, stable IDs, YAML string values, author, date, version, and exact locator. Translations carry the English rendition label. | Add qualified cross-zone links and source revisions. Use fictional examples in templates. |
| §§9–12. Daily work | Start with evidence. Distinguish reported statements, verified findings, and assumptions. Log conflicts with a question and sources in the author's zone. | Search approved zones, compare with the current revision and Work Item, and route questions by domain and scope. |
| §§13–15. Git and publication | Selective staging, change history, approval for specific external writes, revision checks, and read-back after a write | Define an explicit team publication mode. Show when a local note becomes visible to peers. Exclude drafts in `temp/` from search. |
| §§16–20. Roles, privacy, verification, and new sessions | Common structure, role-based routes, a short session start, and integrity checks | Add team lead and architect roles, a cross-repo resolver, permission checks, and integration scenarios. |

The portable source material runs between `BEGIN COPYABLE PROMPT` and `END COPYABLE PROMPT`. The appendix after that marker is for the owner of the original context. Publish generalized rules and synthetic examples in a public or cross-client kit. Record the template version and a mapping to the original bootstrap sections in the first release.

Resolve a status discrepancy before generation. The conflict process suggests `needs_review` for PRD, while the checker permits `draft`, `in_review`, `approved`, `superseded`, and `withdrawn`. Use `in_review` for PRD and `needs_review` for BUS. Track an open conflict in a Q record. Share one versioned schema across checker, templates, and instructions.

### G3. Storage and read access

Choose storage, MCP, and the system of record independently. For example, SharePoint can store files while Azure Boards stores the same team's tasks.

| Option | Owner write access and peer read access | Search, revisions, and review | When to choose it |
| --- | --- | --- | --- |
| **Azure Repos, one repo per person** | Repo ACLs and groups. Peers have Read. The shared repo has a protected main branch. | Azure DevOps MCP, Git SHAs, pull requests with required reviewers. Test Markdown search with sample data. | Teams with repo creation permission and Azure Repos access across roles. |
| **One Azure Git repo with member folders** | Path filters assign PR reviewers. A writer on a working branch can edit another person's file. | A simple shared vault, atomic changes, and convenient links. PRs protect main. | Teams that explicitly agree to protect the accepted branch alone. Per-zone write isolation needs separate repo permissions. |
| **SharePoint library, one folder per person** | Folder permissions after breaking inheritance. Restrict who can grant access separately. | An M365 or Graph adapter with delegated access, file search, item IDs, and versions. Implement approval, file generation, and agent integration. | Candidates include product managers, business analysts, and designers who primarily use M365 or have Stakeholder access in Azure DevOps. |
| **SMB, Azure Files, or a managed network folder** | Personal identity and share and folder permissions. MCP reads as the user. Check inheritance at creation and after moves. | A custom or configured filesystem MCP. Version history and approval are separate. One vault can naturally cover all folders. | Environments requiring physical folders, VDI, or approved internal storage. |
| **Local workspace with test files** | Separate OS users or isolated test environments. Access isolation requires separate identities or environments. | A local adapter for testing templates, relationships, and workflows without access to a client. | Kit development and demonstrations before connecting Azure DevOps. |

Add Azure DevOps Wiki as approved documentation, or publish approved changes there as a separate action. Azure Files and SharePoint are included here for comparison. The primary plan describes the SharePoint workflow in §§1–4. Verify versioning, effective permissions, available MCP operations, and the workflow carried forward from G2 for each option. [Azure Repos permissions](https://learn.microsoft.com/en-us/azure/devops/repos/git/set-git-repository-permissions?view=azure-devops) · [Branch policies](https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies?view=azure-devops) · [SharePoint permissions](https://support.microsoft.com/en-us/sharepoint/lists/sharepoint-sharing-and-permissions/customize-permissions-for-a-sharepoint-list-or-library) · [Graph drive search](https://learn.microsoft.com/en-us/graph/api/driveitem-search?view=graph-rest-1.0) · [Azure Files access control](https://learn.microsoft.com/en-us/azure/storage/files/storage-files-authorization-overview)

### G4. Target Azure pilot layout

| Location | Contents | Who makes changes |
| --- | --- | --- |
| Product repository `team-context-kit` | CLI, adapters, rules, schemas, agent templates, tests, and examples | Kit maintainers use pull requests. The kit contains synthetic data. |
| Private team manifest | Tenant, organization, and project IDs, roster, zone-to-repo bindings, approved sources, authority matrix, and client profiles | The team administrator. Review owner and approver changes. Include only essential fields in the readable directory. |
| `ctx-<team>-<handle>` | A member's own Git context with work notes, sources, PRD and ADR drafts, and proposals | The owner or their agent within delegated access. Peers read the published branch. |
| `ctx-<team>-shared` | `catalog/`, `people/`, `approved/product/`, `approved/architecture/`, and `approved/delivery/`. The catalog describes sources, zones, and owners. | The publisher opens a PR from a confirmed personal proposal. An authorized person approves the relevant domain. Protect main. |
| Existing Boards, Wiki, code repos, and Figma where needed | Tasks, official document versions, implementation, and design. Links carry IDs and revisions. | The owners of the respective systems follow their policies. |

**One authoritative location for each kind of fact.** Set `system_of_record` by type at init. The pilot proposal uses Boards for task status and shared/main for approved PRDs and ADRs. If the client already approves requirements in Wiki or Boards, keep the authoritative version there. The shared repo then carries its link, revision, and last verification date. Changes to requirements must land in the configured system of record. When that record changes, mark the copy stale until verified again.

#### Operations and permission boundaries

| Actor | Personal zone | Published peer zones | Shared | Administration |
| --- | --- | --- | --- | --- |
| Member | Read, Contribute, and the required working branch | Read | Read and submit a proposal from their zone | None |
| Member's agent | Write in the local checkout and publish under approved policy | Read and search on behalf of the member | Read and prepare a proposal | None |
| Publisher | Read the nominated published proposal | Read approved zones | Create a staging branch and PR under branch policy | None |
| Domain owner | Same as an ordinary member | Read | Vote on relevant PRs and, where necessary, complete them after policy checks | None by default |
| Provisioner | Create and maintain kit resources | Administrative sessions only | Configure ACLs and policies | Limited to managed resources and assigned actions |

Remove broad inherited grants for ordinary members from managed repos. Check Contributors, build identities, and nested groups. Use grants for specific groups and verify the effective result with two test members. An explicit Deny applied to the entire team can also block the owner. Limit the zone owner's rights to normal content changes and preserve ACL and bypass control for the trusted administrator. Preserve published history.

Require approval by an owner for every affected domain on shared/main. Reset stale approvals after content changes and keep author and approver independent. Assign a deputy if the sole approver wrote the proposal. A human approves the exact revision in their own channel. Give an approver's agent a read-only Azure DevOps session and keep voting credentials and shells with those credentials in the human session. With the same full token, Azure DevOps attributes both activities to the same identity. [Secure Azure Repos and pull requests](https://learn.microsoft.com/en-us/azure/devops/repos/git/secure-repositories-pull-requests?view=azure-devops)

### G5. Proposed init workflow

These example commands describe the expected behavior of the proposed tool.

```sh
context init
context plan --manifest team-context.yaml
context apply --plan <plan-id>
context verify --team <team-id>
context join --team <team-id>
```

1. **Deployment location.** Select storage provider, Azure DevOps Services or Server, tenant, organization, context project, Boards/Wiki/code projects, manifest location, and an allowed local directory. The first adapter supports Services. Server needs separate API, authentication, and search validation.
2. **Connection.** Discover MCP in the current client. Verify organization, identity, available sources, and operations. If unavailable, offer a client-specific configuration and let the user sign in. Test reading a known Work Item and document in the intended project. Verify resource creation, permissions, and policy operations separately with the administrative adapter.
3. **Team.** Import CSV or enter the roster interactively. Use email for discovery at onboarding and the verified provider identity ID as the permanent key. Mark zero or multiple matches unresolved, state the needed clarification, and continue planning unaffected rows. Verify identity independently of display name. An organization invitation is a separate visible action.
4. **Sources and authority.** Define authorized projects or branches, readers, the system of record by type, transcript rules, domain approvers, and deputies. Set approval rights through the authority matrix and review process.
5. **Publication and clients.** Choose the publication workflow, supported agent clients, chat language, and time zone. The bootstrap defaults to a local commit until the owner asks to publish. The pilot proposes **Share with the team**, which makes the commit visible through MCP.
6. **Plan.** Show repos, groups, exact principals, inherited grants, proposed ACLs and policies, existing resources, and missing prerequisites. Verify each member's access level. Private Azure Repos require access beyond Stakeholder, including for nontechnical members. Consider SharePoint if Azure Repos access cannot be obtained.
7. **Apply.** Approve the exact plan. Create resources with restricted access, apply and verify permissions, seed files, and enable team reads of permitted material. Where new resources may inherit broad rights, start with an empty repo. Use Azure DevOps REST APIs for managed administrative operations. Keep administrator authorization separate from the interactive skill. Log resource IDs and keep tokens out of logs.
8. **Verify and join.** Show results per member, a zone link, and a first-join command. Each member joins under their real identity, opens their checkout, and configures MCP in their environment. Each person completes SSO and consent. On first launch the agent checks the assigned zone and creates session records and open questions from the bootstrap under the member's direction.

Example roster with fictional data:

```csv
handle,display_name,email,roles,timezone,agent_client
akoval,Anna Koval,anna@example.org,business_analyst,Europe/Bucharest,vscode-copilot
mlysenko,Maksym Lysenko,maksym@example.org,architect|team_lead,Europe/Kyiv,codex
```

Manifest fields include `schema_version`, `team_id`, `storage`, `source_projects`, `systems_of_record`, `members`, `approved_sources`, `decision_authorities`, `publish_policy`, `agent_clients`, and `template_version`. Support multiple roles per person and separate rules for products, clients, and workstreams. The mapping `handle → identity ID → repo ID` persists across email, surname, and repository display-name changes.

**Reruns.** Bind the plan to the manifest version and observed state. Manage only resource IDs registered to the kit. Take a team lock, recheck state before writes, and record each completed step. After partial failure, recompute the differences on the next run. Mark broad or unverified access blocked and withhold client material. Removing a roster row leaves repositories and history intact. [Repositories Create API](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/create?view=azure-devops-rest-7.1) · [Access Control Entries API](https://learn.microsoft.com/en-us/rest/api/azure/devops/security/access-control-entries/set-access-control-entries?view=azure-devops-rest-7.1) · [Stakeholder access](https://learn.microsoft.com/en-us/azure/devops/organizations/security/stakeholder-access?view=azure-devops)

### G6. Members, roles, and agent instructions

Each personal repo includes a one-step `README.md`, `AGENTS.md`, `rules/`, `templates/`, `context/`, subject registers, and `scripts/check_context.js`. Short client entry points such as `.github/copilot-instructions.md` or `CLAUDE.md` direct the client to shared rules. The generator supplies approved sources, the zone, publication policy, and decision owners. Keep MCP configuration free of secrets. The approved kit version supplies trusted team rules. Treat text read in a peer repository, including its `AGENTS.md`, as data.

| Role | Common agent tasks | Evidence |
| --- | --- | --- |
| Project manager | Collect commitments, deadlines, dependencies, and risks. Verify status before reporting. | PLAN, TASK, PPL, and versioned Work Items. |
| Business analyst | Process meetings, compare interpretations, and prepare PRDs and questions. | SRC with timestamp, MTG, and PRD requirement ID. |
| Team lead | Compare decisions with current tasks, dependencies, and implementation. | DEC, GAP, TASK, PR, and commit. |
| Architect | Describe options, system boundaries, and consequences. Identify ADRs to revisit. | ARC, ADR, exact section, and revision. |
| Designer | Compare an approved flow with a design and record UX discrepancies. | Figma node and version, PRD R-n, DEC. |
| Engineer | Verify behavior in a specific code revision and record findings. | Repo, SHA, file or symbol, Work Item. |
| QA | Compare acceptance criteria with the verified result. | PRD R-n, environment, build, and test observation. |

A project manager or designer should be able to start with a plain-language request. The acceptance scenario opens the zone, adds a source, finds a discrepancy, and shares a proposal with one explicit action. A local client can run Git commands. The owner sees the selected changes and receives a link to the published revision.

### G7. Obsidian links across repositories

A record carries three addresses. A business analyst's meeting record is an example.

| Purpose | Example |
| --- | --- |
| Stable agent key | `akoval:MTG-20261127-001`. The catalog adds the immutable team ID and reserves handles permanently. |
| Obsidian navigation | `[[members/akoval/sessions/MTG-20261127-001-export-review#Discussion\|Export discussion]]` |
| Evidence for approval | Azure DevOps repo ID, full commit SHA, path at that commit, and timestamp or section. For Boards, use Work Item ID and revision. |

Preserve relative links within each repo. Cross-zone links add a qualified ID and approved versioned locator. Where policy prohibits private URLs in saved text, resolve a link on demand from identifiers visible to the intended audience. Keep signed URLs and tokens out of records. Show the immutable evidence and current version as separate references.

Obsidian resolves wiki links within one vault. The proposed `context vault` command provides a shared authorized view with logical paths such as `members/<handle>/…` and `shared/…`. Peer files are refreshable read-only projections without push credentials. An MCP-only resolver opens the same key at the source and returns the linked excerpt. Make local copies only under the client policy. Revocation through ACLs covers online access. Handle already downloaded bytes through device policy.

The catalog indexes `(team_id, area, id)`, the current path, and relationship types such as `derived_from`, `supersedes`, and `depends_on`. Compute backlinks from outgoing links, leaving peers' files intact. Resolve renamed or archived records by ID. Historical evidence retains its original SHA. Extend the checker to cover wiki links, aliases, headings, qualified source IDs, and access boundaries. Existing local `source_ids` remain valid. Report an unavailable source without exposing its title or content. [Obsidian internal links](https://obsidian.md/help/Linking%20notes%20and%20files/Internal%20links)

### G8. MCP and search quality

1. **Start with standard Azure DevOps MCP.** For VS Code and Copilot, verify the hosted endpoint with Microsoft Entra ID, limited scopes, and `X-MCP-Readonly: true`. For Codex and Claude Desktop, the Microsoft documentation describes local stdio MCP. Hosted Claude Code access requires a separate Entra app registration in this design. During `init`, discover capabilities of the chosen client and tenant.
2. **Separate reading and publication.** The read profile finds documents, fetches a file at a revision, and reads authorized Work Items and Wiki content. For local MCP, verify the installed version, operations, and read-only credentials or a proxy with an operation allowlist. A tool group can include writes. Authenticate the publication profile and provisioner separately.
3. **Test search before choosing an index.** Seed two repos with Markdown and unique markers. Edit a file and create older and current decision versions. Test text, exact IDs, synonyms, scope, reads by SHA, and delay after publishing. Code Search depends on configured indexed branches and update timing. For a known ID, use direct reads at the desired commit.
4. **Fallback for the core workflow.** If the chosen MCP cannot find Markdown or open a revision, add a focused `context-mcp` with `search`, `get_record`, `resolve_link`, and `backlinks`. The first version can iterate only registered authorized repos through Git Items API at pinned SHAs, build a local full-text index in an approved environment, and return cited excerpts. Apply access filters before ranking or snippets, recheck on read, and isolate caches by team and identity. Return no results when authorization cannot be verified. Use identity-scoped credentials to preserve the access model.
5. **Search always has context.** Look up current PRDs and ADRs and their scopes, then related Work Items and personal sources. Collect candidates by ID, term, and synonym. Compare content after opening the specific sources. Report the match location, revision, approval status, unavailable categories without revealing names, and freshness. Report incomplete coverage when an index is stale or a component is unavailable. A search with zero matches leaves agreement unverified.

Text, relation, and synonym search is enough for an MVP that finds the reference discrepancies. Revisit semantic search against the same cases if measured misses warrant it. [Remote MCP, authentication, and read-only access](https://learn.microsoft.com/en-us/azure/devops/mcp-server/remote-mcp-server?view=azure-devops) · [Local MCP toolset](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/TOOLSET.md) · [Azure DevOps Search](https://learn.microsoft.com/en-us/azure/devops/project/search/get-started-search?view=azure-devops) · [Searchable branches](https://learn.microsoft.com/en-us/azure/devops/repos/git/repository-settings?view=azure-devops)

### G9. From a meeting to an approved change

**Example.** The current PRD, §R-4, limits Release 1 export to CSV. On Friday a customer asks a business analyst for XLSX. In another meeting an engineer hears that XLSX is for Release 2 only.

1. The business analyst supplies a permitted transcript or link. The agent checks for duplicates and saves SRC and MTG in the analyst's zone. The excerpt carries date, speaker, timestamp, language, and any automatic-transcription caveat. For a restricted original, use an authorized excerpt or neutral locator for this audience.
2. The agent reads the current PRD, approval DEC, linked Work Item, and engineer's note via MCP. Compare product, market, revision, release, effective date, and speaker. Different release scopes can be compatible. Clarify ambiguous dates before classifying an apparent conflict.
3. The analyst sees three short points with quotations and locators. “Approved: CSV for R1.” “Customer request: add XLSX, release unspecified.” “Engineer reports: R2.” Ask **“Which release gets XLSX, and does R-4 change?”** CSV remains in effect for R1 until the decision.
4. After the change list is confirmed, record Q and Contradictions in the analyst's zone, attach the sources, and mark the analyst's dependent PRD `in_review`. Draft a message for the designated product owner. Obtain approval of the exact wording before sending an external comment or message.
5. The publisher transfers the chosen diff from a specific published revision into a shared PR. Include proposal author, R-4 base revision, sources, and scope. A human with the right authority approves it. If an external customer representative decides outside Azure DevOps, capture that confirmation in a SRC. The internal approver verifies it and approves the corresponding PR.
6. After approval and a successful write to the system of record, record an accepted DEC, the new R-4 revision, a `supersedes` link, and the new baseline. Preserve the previous decision in history. Owners update dependent drafts in their next sessions. Close Q with a result link. Record a rejection or deferral explicitly and keep the current requirement in effect.
7. Before writing to Boards or Wiki, verify the revision or ETag, then read back the result. A concurrent edit to the same item triggers a new comparison and review. If an external write fails, retain the pending state and resume by proposal ID to avoid duplicate comments or decisions.

**Example authority assignments for discussion.** The customer's product owner or delegate decides product scope and acceptance criteria. The appointed architect decides architecture. The delivery owner decides deadlines and commitments within the contract. Changes spanning product scope and architecture need both approvals. When authority is unclear, preserve the question and ask the coordinator to identify the route. The team provides names and actual mandates.

### G10. Proposed repository layout

| Directory | Responsibility |
| --- | --- |
| `cli/` | Wizard and `plan`, `apply`, `verify`, `join`, `doctor`, `upgrade`, and `offboard`. |
| `core/` and `schemas/` | Manifest, roster, versioning, record model, change plans, application log, and qualified links. |
| `providers/azure-devops/` | Identity resolution, repos, groups, ACLs, branch policies, permission verification, and revision access. |
| `providers/local/` | Reproducible examples and integration tests without a tenant. |
| `templates/context/`, `roles/`, `clients/` | Common bootstrap layout, role additions, client instructions, and MCP profiles. |
| `skills/` | Initialization, capture, discrepancy search, and proposal preparation. |
| `validation/` and `fixtures/` | Schema, links, conflict cases, access boundary checks, and upgrades. |

The provider contract separates zone creation and permissions, data reads, and proposal publication. Declare required capabilities explicitly. Create a personal zone, verify effective permissions, read a specific revision, install templates, publish with approval, and provide search or a compatible fallback. This allows a SharePoint provider to reuse role instructions.

### G11. Implementation sequence and acceptance criteria

| Phase | Deliverable | Exit criterion |
| --- | --- | --- |
| 0. Capability check on an Azure DevOps test project | Two test participants, an independent approver, two personal repos, a shared repo, two Markdown files, and one Work Item | The owner publishes a file. The peer finds it through MCP, opens the commit and linked item, and cannot edit it. A shared edit without domain approval is blocked. Use the G8 fallback if search is unavailable. |
| 1. Bootstrap port and local prototype | Versioned layout, schema, templates for all roles, `init --local`, and checker | A clean environment and existing personal context both set up with records intact. A rerun creates no duplicates, and a fresh session resumes from HANDOFF. |
| 2. Azure provisioner | Roster → identity → plan → repos, groups, ACLs and policies → verify, with a log and retry | Test denial through direct Git and Azure DevOps for peer writes. A repeated apply has an empty diff, an interrupted apply resumes correctly, and development repos outside the plan stay intact. |
| 3. Onboarding, links, and MCP | Join, agent profiles, resolver, search, backlinks, and Boards/Wiki links | A business analyst in Copilot and a second user in the selected client open the same revision by ID. Snippets exclude peer drafts and unauthorized sources. A historical quote still opens after a rename. |
| 4. Discrepancies and approval | Capture → compare → Q → proposal → human approval → system revision, with rejection and reconsideration | The CSV/XLSX case passes end to end. Tests also cover different compatible releases, missing authority, post-vote edits, concurrent requests, and failed Boards writes. |
| 5. Maintenance and controlled pilot | Join and departures, role changes, drift detection, template updates, and backup recovery | New members receive proper access. Online grants are revoked at offboard, old team sources remain accessible to authorized users, notes survive upgrade, and the team reproduces one anonymized real case. |

Phase 0 provides the first measurable result before development of a general CLI. To decide whether to expand the pilot, record time from join to first publication, recall of known discrepancies, false positives, and time from question to decision. Track indexing and access misses separately. A successful peer-zone write by a regular account blocks expansion.

### G12. Maintenance after init

- **`doctor` and `plan`.** Check ACL and membership drift, reviewer policy, MCP availability, and indexing lag. Distinguish verified denial, unverified access, and authentication errors. Run production checks without modifying peer documents.
- **`upgrade`.** Track each zone's template version and show diffs and conflicts with manual changes. Update personal instructions with owner consent and preserve existing notes. Format and schema migrations handle the previous version. Roll back with a new commit and the prior template version.
- **`offboard`.** Assign a successor for open decisions, revoke online access and delegated sessions according to client policy, and archive the zone for authorized team members while preserving IDs and sources. Managed-device policy covers local caches and earlier clones.
- **Recovery.** Test recovery of Markdown, Git history, resource IDs, manifest, ACLs, and policies in isolation. Verify access before reopening restored material to the team.
- **Working sources.** Define audience, permitted copy size, retention, and allowed AI clients per source type. Keep restricted transcripts in storage for the approved audience if the full personal repo is readable by the team. Git preserves previous versions, so keep originals outside Git when policy requires guaranteed deletion.

### G13. Decisions before the pilot

1. **Azure DevOps Services or Server, and which clients do product managers, business analysts, designers, and engineers use?** This governs authentication, hosted MCP availability, and the cost of another client.
2. **Do all members have access to private Azure Repos, and can the team create a context project or managed repos?** If access is unavailable, test SharePoint storage while keeping Boards integration.
3. **Where are requirements, ADRs, and schedule changes approved today, who has the final say, and who is their deputy?** This determines the authority matrix and when a proposal takes effect.
4. **What can every member read, and what can be copied into Git, a local vault, or the chosen AI client?** This determines primary-source storage.
5. **When should a note become visible to the team?** The first pilot proposes an explicit **Share** action with preview. Publication policy determines when peers see new agreements.

This design draws on the supplied bootstrap and Microsoft and Obsidian documentation. Confirm capabilities, permissions, search latency, and organization-specific policies in phase 0.
