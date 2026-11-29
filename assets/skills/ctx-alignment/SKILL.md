---
name: ctx-alignment
description: Compare a current project topic with saved peer changes at session start or after new evidence.
---

# Check alignment

Use on new chats, after capture, and when asked “Who else is working on this?” Write only in the active personal zone.

1. Read STATE, OPEN-QUESTIONS, HANDOFF, and the latest SES. Use the active record’s `id, work_items, feature, release, topics, related` in an approved local JSON file. Use `ctx alignment --active temp/active.json --term export --term download` from the owner’s zone. Repeat the same active query while resuming a page. The CLI captures the peer HEAD, uses the fully reviewed seen SHA if reachable, and reads commit history and saved work separately. First or missing cursors and new topics scan current indexes, including older records. A committed deletion shows the last revision; a move retains its ID.
2. Read up to ten peer records. Prioritize a work item or direct reference, then feature and release, then topics, then words or synonyms. Inspect the same feature across releases when thematically related. Compare the exact claim, scope, audience, date, and effects. Mark drafts WIP and unreadable Git or sync coverage unknown. Confirm suspicious local bytes before quoting. Report days since the last session when known.
3. Classify every relevant pair as parallel_work (overlapping activity), incompatible_claims (mutually exclusive statements in the same scope), compatible_scope_difference (consistent once scope is distinguished), or insufficient_evidence (a material fact is missing). Unrelated pairs require no notification. Unknown release or authority usually needs clarification.
4. For each finding, show two exact passages with authors, paths, heading/timestamp, and revision; explain the practical consequence and give one question with its recipient. With fewer than two usable excerpts record a coverage question. Owners communicate through their normal channel.
5. Reuse one FND per unordered pair. A validated `ctx finding --input temp/finding.json` preview takes `class, subject, question, ask, consequence, evidence`. Each evidence item supplies `record, path, locator, revision, quote`; use `deleted: true` for a removed record with a reachable old version. Save an agreed update with `--yes`. Keep multiple theses under distinct subject headings on the same FND. Retain discussion and check status. Repeated wording and revisions produce no new notice. A pair marked not-relevant reopens after a commit changes a cited record; a draft alone or a commit on a different file does not reopen it.
6. State which zones and how many records remain. When all displayed candidates have been reviewed and the owner approves, repeat the scan command with `--ack <scan ID>` to record coverage. In HANDOFF record the peer SHA, last reviewed path, remaining work and next action. Continue the next page next session. Report unverified coverage and leave its cursor in place. Offer a single local commit for findings, handoff and cursor changes after showing the diff.

Example: “A’s R1 note says ‘CSV is the only export format for R1.’ B’s saved draft says ‘XLSX is the only export format for R1.’ The feature team could implement different interfaces. Anna, which statement applies to R1?” XLSX for R2 can be a compatible scope difference; unknown release needs a question.
