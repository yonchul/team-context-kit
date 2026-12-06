---
name: ctx-session-review
description: Recover a context session, review pending changes before switching work, and leave an actionable handoff.
---

# Review the session

First run the kit version check from AGENTS.md (`ctx status --json`) and finish any required upgrade, as its own commit, before anything else. At startup read your own context index, project, state, handoff, open questions, and the latest changelog. Report the previous result, evidence, unresolved question and next step. Check alignment. Use only your active zone for writes.

Before switching:
1. Inspect Source Control or run `ctx review` from your zone to see staged, working and untracked contents, renames and deletions. Group by topic. For an explicit continuation of the same item, continue.
2. Show a numbered recap and wait for a choice for every topic. Show the selected paths and their intent. Recheck bytes, staged and unstaged diff immediately before action. With `ctx review apply`, use the approved review ID and exact paths. If something changed, show the new recap and ask again. Handle partial staging and files shared by two topics in Source Control.
3. Save only chosen changes in a new commit or create a named stash of the agreed paths including selected untracked files. Check the stash and selected paths, report its exact revision and restore with apply. Keep the stash until verified. Show conflicts for a user decision. Use built-in Source Control and Timeline for ordinary work.

At close update changed records and indexes, add one SES for substantive work, then update STATE, HANDOFF, OPEN-QUESTIONS and CHANGELOG as applicable. Handoff includes result, evidence, next action, and any peer scan continuation. After a release closes, a record is superseded, or once a month, run `ctx archive`, show candidates and review-due records, and archive only the IDs the owner agrees. Run `node scripts/check_context.js` in your own zone and show the result. Ask before committing. A read-only session needs no empty log.

Example: “1. R1 CSV scope confirmed. 2. Follow-up XLSX draft. Save one in history and stash two under XLSX follow-up?” Once approved, recheck the two changes and report the commit and stash separately.
