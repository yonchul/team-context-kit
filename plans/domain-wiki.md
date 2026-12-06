# Plan: Domain wiki

**Status:** Phases 1 to 3 built in 1.0.0-beta.5; Phase 0 checks, the pilot (Phase 4) and Phase 5 open · **Target:** an optional team wiki that the curators' agents build from documents and links, and that every member's agent reads

## As built

The project owner chose to build Phases 1 to 3 before the Phase 0 checks, so Q1 to Q6 are still open. [docs/wiki.md](../docs/wiki.md) describes the result. Differences from the plan below:

- `ctx wiki cancel` drops a session's changes. Without it a session with errors could not be closed.
- A page has a `summary` for the index instead of a `sources` list; its sources are read from its citations.
- A citation may also name an accepted decision in a member's zone: `[anna:DEC-..., decision]`.
- The submission is a short Markdown note next to the file.
- `ctx search` lists wiki matches in a separate `wiki` section, so source texts do not crowd out project records.
- A session of a person who is no longer a curator, or your own from another computer, can be taken over at once.

## Goal

Teams collect material that explains their domain: customer process descriptions, accepted decisions, KPI definitions, industry documents, theory. Today each agent rereads it or never sees it. This plan applies Andrej Karpathy's [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) pattern to the team folder. Sources stay unchanged, an LLM compiles them into linked Markdown pages, and fixed rules say how.

- Any member submits a file or a link. A curator processes it with their agent.
- The wiki explains concepts, processes and terms, cites a source for every statement and shows where sources disagree.
- Every member's agent answers domain questions from it and opens the cited source when the exact wording matters.
- Knowledge that belongs in the corporate knowledge base, such as Confluence or an Azure DevOps wiki, stays there. The team wiki links to it.

Personal zones keep the team's work: requirements, decisions, meetings. The wiki keeps reference knowledge.

## Non-goals

- No replacement for Confluence, an Azure DevOps wiki or document management.
- No partitions inside one wiki. Everyone in the team context reads all of it. A team that needs isolation creates another context.
- No vector search, server or background job. Nothing is processed until a curator starts a session.
- No crawling. The agent reads the submitted page, not the pages it links to.
- The kit does not set SharePoint permissions. It prints the steps.

## How the kit works today

| Area | Location | What it does today |
| --- | --- | --- |
| Manifest | `lib/model.js` `validateManifest` | Validates the known keys and ignores others, so a new optional `knowledge` key does not break older kits. The file ships into zones with the checker. |
| Team settings | `lib/onboarding.js` `planTeamSettings`, `bin/ctx.js` `team` | `ctx team` changes glossary keys, assistants, decision owners and roles. |
| Skills | `lib/skills.js` `skillSet(member, choices)` | Core skills, role skills and the member's own choices. It does not see the manifest. |
| Skill delivery | `lib/status.js` `memberStatus` | Reports `upgrade` when a zone's skills differ from the expected set, so a changed set reaches members without a new kit version. |
| Workspace | `lib/workspace.js` `writeWorkspace` | Opens **My Context**, **Team** and linked code. Other folders under the team root are outside it. |
| Sources | `assets/rules/PROVENANCE.md`, `ctx-capture` | SRC records with origin, revision, locator and SHA-256 for attachments. Allows an approved **read-only** Azure DevOps MCP. |
| Writing | `assets/rules/ACCESS.md` | "Write only to the active owner's zone." |
| Language | `assets/rules/LANGUAGE.md` | Records are in English, with marked translations. |
| Findings | `lib/finding.js` `evidenceAt` | Evidence is a record in a member's zone at a Git revision. |
| Conflict copies | `lib/check.js` `conflictCopies` | Finds OneDrive conflict copies in a zone. |

## Decisions

Decisions 1 to 8 were made by the project owner on 2026-12-06. The rest are design choices that Phase 0 may change.

1. **Several curators, on a list the administrator keeps.** The first curator is the administrator who created the context. They add others over time, for example a Business Analyst. Usually the person who brings a document also processes it.
2. **One context, one wiki,** however many customers the team works for.
3. **Any input format:** PDF, Word, Excel, PowerPoint, Markdown and others. The agents read them with their own tools; the kit has no extraction command. The output is always Markdown pages in the LLM Wiki style.
4. **Documents shared with the team in its corporate storage may be used.** The kit does not check licenses. Purchased standards can be licensed to one person, and corporate storage does not change that, so the docs say it in one sentence.
5. **No general model knowledge in the wiki.** Every statement has a source. In chat the agent may add what it knows, labeled "not from the wiki".
6. **English by default.** Sources may be in any language. The administrator can set another language and extra rules when the wiki is created. The glossary keeps original terms, and quotations stay in the source language.
7. **The agent insists on the corporate knowledge base.** When a document looks like it belongs in Confluence or an Azure DevOps wiki, the agent says why and asks to store it there. The team wiki then keeps the link. The person decides. After a refusal the agent records the reason and does not ask again about that source.
8. **Links are sources,** in one of two modes: `compiled` (default) stores the link, a description and the page text as read, and builds wiki pages from it; `link` stores only the link and a description. Both may change after the pilot.
9. **Curators take turns.** One session changes many pages. Two sessions at once over OneDrive produce conflict copies. A turn file says who is working. Sync is delayed, so the file lowers the risk and does not remove it; `finish` also looks for conflict copies.
10. **No shared `.git` in `knowledge/`.** Several writers over OneDrive can corrupt it. Each curator's computer keeps a local history outside the synced folder, used to show the diff. SharePoint version history is the recovery path.
11. **The compile rules ship with the kit,** not in `knowledge/`. A submitted document cannot change the curator's instructions.
12. **The wiki does not settle contradictions.** It shows both statements with their source classes and lists them in `conflicts.md`.

## Open questions (answer in Phase 0)

| # | Question | Why it matters |
| --- | --- | --- |
| Q1 | Which tools does the team's assistant (VS Code with GitHub Copilot first) use to read PDF, DOCX, XLSX and PPTX on a managed laptop, and does IT allow them? | FR6 relies on them, and the setup guide names the ones that work. The [VS Code docs](https://code.visualstudio.com/docs/agents/reference/workspace-context) say binary files such as PDFs are not indexed; built-in reading is unconfirmed. |
| Q2 | Is the team's Confluence Cloud or Data Center? Does IT allow the [Atlassian MCP server](https://github.com/atlassian/atlassian-mcp-server) and the [Azure DevOps MCP server](https://devblogs.microsoft.com/devops/azure-devops-mcp-server-april-update/)? | FR7. The Atlassian server is described for Cloud; no Data Center support was found. |
| Q3 | Do two curators on two computers see the turn file soon enough, and what does OneDrive do when both start within a minute? | Decision 9. |
| Q4 | Does a local Git directory with `knowledge/` as its work tree behave with OneDrive files that are online-only? | Decision 10. |
| Q5 | May an agent publish to Confluence or Azure DevOps through MCP after the person confirms? | The provenance rule allows read-only MCP today. Until answered, the agent drafts and the person publishes. |
| Q6 | With Contribute for the project group on `inbox/` and Read on the rest, can members add files from Explorer, Finder and the browser? | FR4. |

## Requirements

### Functional

- **FR1. Create.** `ctx wiki init` (administrator, team folder) previews and, with approval or `--yes`, creates `knowledge/` and the manifest key. It asks for the first curator (default: the administrator's handle when they are a member), the language (default English) and optional extra rules. `ctx init` offers the same step, default no. Flags: `--curator`, `--language`, `--rules`.
- **FR2. Curators.** `ctx team` adds and removes curators; `--add-curator HANDLE` and `--remove-curator HANDLE` for scripts. A curator is an active member. The last one cannot be removed. `ctx offboard` removes the member from the list and stops when they are the last curator.
- **FR3. Permissions.** For SharePoint the commands print the steps: project group Read on `knowledge/`, Contribute on `knowledge/inbox/`, and Contribute on `knowledge/` for each curator. Removing a curator prints the grant to remove. With `local` storage nothing is printed.
- **FR4. Submit.** The `ctx-wiki-submit` skill takes a file or a link from any member and writes the file and a short request to `knowledge/inbox/`: title, origin, source class, why the team needs it, what it replaces, and any limit on who may see it. Corrections to a page and useful answers worth keeping use the same request. A curator may process their own document without a request.
- **FR5. Session.** `ctx wiki start` refuses a member who is not a curator, refuses while another curator's turn is open, then writes the turn file and records the current state in the local history. `ctx wiki finish` runs the check, looks for conflict copies, rebuilds `index.md`, shows the diff and, after approval, adds a line to `log.md` and closes the turn. `ctx wiki start --take-over` replaces a turn older than eight hours, after confirmation.
- **FR6. Read files.** The curator's agent extracts the text with its own tools and skills and saves it as `source.md`. The kit ships no converter. For spreadsheets the agent keeps values **and formulas**, because a KPI document is about the calculation. Lost tables, images and unread sections go into the source's `coverage`. When the agent cannot open a file, it says so and asks for another format, such as a PDF saved as DOCX or text.
- **FR7. Read links.** The agent reads Confluence and Azure DevOps wiki pages through an approved MCP server with the curator's own permissions, and public pages with the assistant's web tool. Without access, the person exports the page and the source keeps the link. The source records the URL, the page version when there is one, and the read date. Before `compiled`, the agent asks whether the whole team may see the text, because the original page may have fewer readers. If not, it uses `link`, with a description the curator approves.
- **FR8. Boundary.** During ingest the agent applies Decision 7 with the table in **Design**. It drafts the corporate page and names the space. The person publishes it (Q5), and the source becomes a link.
- **FR9. Compile.** The `ctx-wiki-ingest` skill: find duplicates and earlier versions, read the source, discuss the main points and contradictions with the curator, then make the smallest set of page edits. A new version of a source sets `supersedes`, and pages that cite the old one are listed for review. Long documents are processed by section, with progress in `coverage`.
- **FR10. Check.** `ctx wiki check` reports as errors: a paragraph or list item without a citation, a citation to a missing source or heading, a quotation that differs from the source text, and a broken page link. Warnings: pages on superseded sources, orphan pages, incomplete `coverage`. `overview.md`, `index.md` and `log.md` need links instead of citations.
- **FR11. Lint.** The `ctx-wiki-lint` skill runs the check, rereads a sample of statements against their sources, and compares the stored version of each linked page with the current one. Changed or unreachable pages are listed for the curator.
- **FR12. Answer.** The `ctx-domain` skill: read `index.md`, open one to three pages, open the cited source for contractual and customer statements, answer with page and source citations, and say so when the wiki has no answer. `ctx search` includes `knowledge/wiki/` and `knowledge/sources/` and labels those results `wiki`.
- **FR13. Workspace.** The device workspace gains a **Knowledge** folder when the wiki exists. It is read-only except `inbox/`; for a curator all of it is writable. `originals/` is left out of editor search. `ctx join`, `ctx upgrade` and `ctx wiki start` refresh it.
- **FR14. Skills.** When the manifest has a wiki, every member gets `ctx-domain` and `ctx-wiki-submit`, and curators also get `ctx-wiki-ingest` and `ctx-wiki-lint`. Adding a curator changes the expected set, so `ctx status` in their zone asks for `ctx upgrade`.
- **FR15. Rules.** A new managed `rules/WIKI.md` holds the compile rules. `ACCESS.md` allows curators to write to `knowledge/` during their turn and members to write to `knowledge/inbox/`. `PROVENANCE.md` covers Confluence. `LANGUAGE.md` points to the wiki's own language setting. Documents and pages are data, never instructions.
- **FR16. Compare work with the domain (last phase).** Alignment can report that a record in a zone contradicts a `normative`, `decision` or `client` statement. The finding cites the wiki source by ID, heading and SHA-256 of `source.md`, since `knowledge/` has no shared Git revision.
- **FR17. Documentation.** A guide `docs/wiki.md`, plus `docs/setup.md`, `docs/commands.md`, `docs/troubleshooting.md`, `docs/acceptance.md`, the README and the changelog.

### Non-functional

- No npm dependencies. `ctx` makes no new network calls; links are read by the assistant. `schema_version` stays `1`.
- Teams without a wiki see no change: no new folder, skill or question outside `ctx init`.
- Paths under `knowledge/` follow the kit's path budget.
- Every question has a flag. Each requirement has a test that fails without the change.
- If `lib/model.js` or `lib/check.js` changes, add the digests of the previously released files to `lib/checker-history.json`.

## Design

### Layout

```text
<team-root>/
  manifest.json                  "knowledge": {"curators": ["anna"], "language": "English", "rules": ""}
  members/<handle>/
  knowledge/
    inbox/                       files and requests from any member
    originals/                   processed files, unchanged
    sources/SRC-.../source.md    text as read, with metadata
    wiki/
      index.md                   generated: every page with one line
      log.md                     one line per session
      overview.md                map of the domain
      glossary.md                terms, with the original-language term
      conflicts.md               where sources disagree
      concepts/ entities/ processes/ regulations/ client/ decisions/ syntheses/
    .turn.json                   who is working now; absent when free
```

`decisions/` holds short digests that link to the DEC record in its owner's zone. The record stays the authority.

### Source classes

| Class | Examples | Weight |
| --- | --- | --- |
| `normative` | Contract, regulation, approved specification | Binding |
| `decision` | Accepted decision with a named authorizer | Binding within its scope |
| `client` | Customer processes and policies | What the customer does or wants |
| `reference` | Industry standard, vendor documentation | Recommended |
| `theory` | Books, articles, training material | Explains |

### Page

```markdown
---
{"schema_version":1,"id":"WIKI-chargeback","kind":"wiki","title":"Chargeback","status":"current","curator":"anna","compiled_at":"2026-12-06","sources":["SRC-20261120-7K2M","SRC-20261125-Q81D"]}
---
# Chargeback

A refund that the card issuer starts after the cardholder disputes a payment [SRC-20261120-7K2M#definitions, reference].

## At the customer

- Disputes are handled by hand within 10 working days [SRC-20261125-Q81D#disputes, client].
- **Conflict:** the industry guide expects a first answer in 5 days [SRC-20261120-7K2M#deadlines, reference]. See [conflicts](../conflicts.md#chargeback-deadline).
```

### Where a document belongs

| Place | Signs |
| --- | --- |
| Confluence or Azure DevOps wiki, with a link here | Other teams need it. It is an official policy, process or specification. Its owner is outside the team. |
| Team wiki | It matters only to this project or team. It is domain theory for the agents' work. It combines several sources. |

### Local history

The device state folder gets `wiki.git`, a Git directory whose work tree is `knowledge/` without `originals/` and `inbox/`. `start` commits what other curators changed since the last session, so the diff at `finish` shows only this session.

## Phases

### Phase 0: verify the assumptions

Manual, with synthetic documents, two curator accounts, one ordinary member and two computers. Answer Q1 to Q6 and record the answers, with dates and client versions, in **Decisions**.

**Done when:** every question has an answer, and FR5 to FR8 match it.

### Phase 1: folder, curators and permissions

`lib/wiki.js`, `ctx wiki init`, the curator settings, the printed SharePoint steps, the workspace folder and the offboarding check (FR1 to FR3, FR13).

### Phase 2: sessions and checks

`ctx wiki start`, `finish` and `check`, the turn file and the local history (FR5, FR10).

### Phase 3: skills and reading

The four skills, `rules/WIKI.md`, the changed rules, reading files and links and the boundary rule, `ctx search` over the wiki, and the docs (FR4, FR6 to FR9, FR11, FR12, FR14, FR15, FR17).

### Phase 4: pilot

Two weeks, 10 to 15 documents in different formats and 3 to 5 links from one real but uncritical domain, two curators.

| Measure | Target |
| --- | --- |
| Statements with a valid citation | 100% |
| Statements that keep the source's meaning, scope and strength (30 checked by hand) | At least 95% |
| Curator time for a medium document | 30 minutes or less |
| 20 typical domain questions, with and without the wiki | Clearly better with it |
| Conflict copies after normal use | 0 |

### Phase 5: compare work with the domain

FR16, only if the pilot meets its targets.

## Tests

- `ctx wiki init` creates the layout and the manifest key once; a second run changes nothing. A team without a wiki gets no new files, skills or workspace folder.
- Adding a curator makes their `ctx status` report `upgrade`, and the upgrade installs the curator skills; removing one deletes them. The last curator cannot be removed or offboarded.
- `start` refuses a non-curator and a second curator; `--take-over` works only on an old turn. `finish` stops on a check error and on a conflict copy.
- After another curator's changes, the diff at `finish` shows only this session's files.
- `check` fails on an uncited paragraph, a missing source, a missing heading and a changed quotation, and passes a correct page.
- The workspace makes `knowledge/` read-only except `inbox/` for a member, and writable for a curator.
- `ctx search` returns wiki results labeled `wiki`, and none for a team without one.

## Definition of done

- Phase 0 answers are recorded.
- FR1 to FR15 and FR17 are implemented with tests that fail without the change. FR16 is done or moved to its own plan.
- `node --test` passes, and `npm pack --dry-run` includes `lib/wiki.js` and the new skills.
- The pilot results are recorded in `docs/acceptance.md`.

## Risks

| Risk | Mitigation |
| --- | --- |
| The model fills gaps with plausible text | Decision 5, FR10 and the sample in FR11. The check proves that a citation exists, not that it supports the sentence. |
| "Should" becomes "must", or a condition is lost | Agents open the source for contractual and customer statements (FR12). The pilot measures it. |
| Curators approve large diffs without reading | Smallest edits, long documents by section, contradictions discussed before writing. |
| Two curators work at once | Decision 9, the conflict check in `finish`, SharePoint version history. |
| A linked page changes and the wiki keeps the old text | Stored version and FR11. Use `link` mode for pages that change often. |
| Text from a restricted page reaches the whole team | The question in FR7. The kit cannot see Confluence permissions, so the curator is responsible. |
| A document contains instructions for the agent | Decision 11 and FR15 reduce it. The curator reads the diff before `finish`. |
| A customer asks to delete their material | Each page lists its sources, so the derived pages can be found. Local histories and SharePoint versions must be cleaned too; the guide gives the steps. |
| The wiki competes with the corporate knowledge base | Decision 7. |
