# Daily work in a personal zone

How a member works with Copilot in their own zone: resume, capture evidence, compare with teammates, decide, close the session, and archive finished records.

## Start and switch topics

Open the workspace and ask Copilot to resume your last handoff. The `ctx-session-review` skill reads the current state, open questions, and handoff and looks for pending changes. Before switching topics, inspect staged changes, unstaged changes, and new files. Review the recap and choose which files to commit or set aside.

Use VS Code **Source Control** to stage and commit selected files and **Timeline** to open an earlier revision. `ctx review` is the CLI equivalent for checking exact working bytes and preparing an approved commit or stash. Restore a named stash with Git's apply operation and verify the restored content before removing the stash.

## Capture, compare, and decide

1. Capture a meeting excerpt as a source with a speaker, revision, and timestamp or section. Put any unresolved scope questions in `context/OPEN-QUESTIONS.md`.
2. Run `ctx alignment` against the current topic and related work items. The output distinguishes the last accessible commit from saved working text and identifies unreadable or unreviewed material. It starts with up to ten peer records. To acknowledge reviewed coverage, repeat the same query with `--ack <scan-id>`.
3. Examine both passages. Determine whether there is parallel work, a conflict, a difference in scope, or insufficient evidence. Ask the appropriate person one specific question and save relevant evidence as a finding in your zone.
4. When the issue is resolved, write a local decision with scope, participants, outcome, and supporting sources. Use `accepted` when the recorded approver is authorized for that scope and the source has a precise locator. Use `reported` when the source records a decision that still needs formal confirmation. Link resolved findings to the decision.

The core skills, installed for everyone, cover this workflow:

| Skill | Use it to |
| --- | --- |
| `ctx-search` | Find a record, owner, source, or revision by stable ID, topic, or terminology. |
| `ctx-capture` | Record new evidence and questions from a meeting, email, or document. |
| `ctx-link-impact` | Trace which requirements, decisions, tasks, and tests depend on a proposed change. |
| `ctx-update` | Edit a record in your zone while preserving its identity, sources, and history. |
| `ctx-alignment` | Compare your active topic with peers' authorized records and working revisions. |
| `ctx-decision` | Document a clarification, its approving authority, and the versioned evidence. |
| `ctx-session-review` | Resume a handoff, review working changes, and close the session. |
| `ctx-transition` | Prepare a handover, take over somebody's work, or catch up after an absence. |
| `ctx-skill-author` | Write your own skill in `my-skills/` for a task you repeat. |

Your roles add more skills, such as `ctx-story-refine` for a Business Analyst or `ctx-test-design` for QA. Run `ctx skills` to see yours and the ones you can add. [Skills by role](skills.md)

## Close the session

Update the affected records and registers. Record completed work, remaining questions, and a concrete next step in `context/HANDOFF.md`. Run `node scripts/check_context.js` from your zone. Review the diff before committing. Finish OneDrive sync before opening the same zone on another device.

## Archive finished context

Agents read the section registers first, so a record that is still listed there competes with current work. Archive finished records rather than old ones: a decision accepted two years ago can still apply, while last month's superseded draft does not.

| Tier | Records | How agents read them |
| --- | --- | --- |
| Current | drafts, records in review, accepted decisions, approved requirements, open findings, recent sessions | first, from the registers |
| Finished | resolved findings, done tasks, released changes, completed plans | on request or through a link |
| Retired | superseded, withdrawn, revoked, rejected, cancelled | as history only |
| Archived | anything under `archive/` | as history, by ID, or when nothing current answers |

`ctx archive` lists the records that can move:

- **Candidates:**
  - retired records;
  - finished records after 90 days (`--older-than`);
  - meetings and sessions after 90 days, except the latest session;
  - sources no current record cites.
- **Held back:** records cited by current work or by `context/` files, and records with uncommitted changes. They stay in place.
- **Due for review:** current records whose `last_reviewed` (or `updated`) is older than a year (`--review-after`). Age only prompts the owner to confirm, update, or retire them.
- **To restore:** archived records whose status is current again.

Preview a move with `ctx archive --id PRD-20261129-0001` and apply it with `--yes`. Only finished records move: an approved requirement, an accepted decision, or a stakeholder or runbook with status `current` stays until it is superseded, withdrawn or set to `archived`, and the command refuses records held by current work. The record keeps its ID and moves to `archive/`. It gains `archived_at` and `archived_from`, and the command updates registers, Markdown links and Obsidian links in the style they were written. `ctx archive --restore --id …` moves it back. A finding that reopens while archived returns to `findings/` automatically.

Links count as references, not only IDs, so a current record that links to a finished one by path also holds it back. `ctx search` and `ctx alignment` list archived and retired records after current ones and label each result with its `tier`. The generated workspace leaves `archive/` out of editor search.

Store restricted transcripts, private notes, and personal material outside the synced zone. A team reader may be able to see any working file, stash, or older revision stored there, including files ignored by Git.

## Files and record format

```text
<team-root>/
  manifest.json
  TEAM.md
  members/
    <handle>/
      AGENTS.md
      START-HERE.md
      CHANGELOG.md
      context/
        INDEX.md
        PROJECT.md
        STATE.md
        HANDOFF.md
        OPEN-QUESTIONS.md
        peers-seen.json
      sources/
      requirements/
      decisions/
      findings/
      sessions/
      templates/
      scripts/check_context.js
```

Each record is Markdown with one JSON object between the opening and closing `---` lines. Use `ctx new-id SRC` or the appropriate kind to generate a stable ID, then copy the corresponding template into its section and update that section's index. A record keeps its ID when renamed or moved.

| Kind | What it records |
| --- | --- |
| `SRC` | A versioned piece of evidence and where to verify it. |
| `MTG` | A meeting and its sources, questions, and next steps. |
| `PRD` | Product requirements, scope, and references. |
| `ADR`, `DEC` | An architecture or other project decision and how it was authorized. |
| `FND` | Two records that overlap or disagree, the exact evidence, and the outstanding question. |
| `SES` | A substantive session, verification, and the next step. |

Use a relative Markdown or Obsidian link inside a zone. Across zones use `handle:ID` with a path, heading or timestamp, and revision. For example, use `anna:PRD-20261129-0001` and cite the `Requirements` section at a commit SHA or mark the saved copy as `wip`. [Record and finding examples](records.md)
