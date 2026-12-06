---
name: ctx-wiki-ingest
description: 'Curators only: process documents and links into the team wiki. Use when the owner wants to add a document or a link to the wiki, work through its inbox, or correct a page.'
---

# Build the domain wiki

Follow `rules/WIKI.md`. Read and agree first. Open the session only when you are ready to write, because it blocks the other curators.

## Before the session

1. Run `ctx wiki status`. If another curator is working, tell the owner. You can still read and prepare.
2. "Process the inbox" means everything in it. Read each file with its note, if there is one.
   - File: use your own tools and skills for its format. Read all of it. For a spreadsheet keep the values and the formulas. If you cannot open it, say so and ask for another format. Never guess the content.
   - Link: use an approved MCP server for Confluence or Azure DevOps, or your web tool for a public page. Read only that page, not the pages it links to. If you have no access, ask the owner to export the page.
3. Look in `wiki/index.md` for the same document, an earlier version, and pages it touches.
4. Ask the owner once about all documents together. For each one give:
   - the main points, the new terms, and what contradicts existing pages;
   - where you think it belongs, by the table "Where a document belongs". Insist when it is not this wiki. The owner decides;
   - what you do not know: where it comes from, whether it is current, whether the whole team may see its text, and what matters most. If the owner does not know the origin, record it as unknown.

## Session

5. Run `ctx wiki start` and follow the extra rules it prints. Use `--take-over` only when the owner confirms that the other session is over. With SharePoint, wait for the owner to confirm that OneDrive is Up to date, then run `ctx wiki status`: it must name the owner.
6. Work on one document at a time. Write `source.md`.
   - Mode `compiled`: move the file from `inbox/` to `originals/` and record its SHA-256. A long document goes section by section, with the progress in `coverage_notes`.
   - Mode `link`: store only the address and a description. Leave the file in `inbox/` for now and skip step 7.
7. Make the smallest set of edits: update pages that exist, add a page for a new concept, and link it from `overview.md` or another page. Update `glossary.md` and `conflicts.md`. When a source replaces an older one, go through every page that cites the old one.
8. Run `ctx wiki check` and fix every error. The check proves that a citation exists. Reread each new statement against its source yourself.
9. Run `ctx wiki finish` without `--yes`. Show the owner the changed pages, the new index lines, the descriptions of links, the warnings and the Review ID. After the owner approves, run `ctx wiki finish --yes --review-id ID --message "what was added"`.
10. Delete the processed notes from `inbox/`. For a document kept only as a link, ask the owner before deleting its file: it may be their only copy.

If the owner needs time during the session, offer to close it. To drop the changes, preview `ctx wiki cancel`, and after the owner approves repeat it with `--yes --review-id ID`.

`wiki/log.md` records the session, so a wiki session needs no SES record. Note unfinished work in HANDOFF.

Example: a KPI handbook becomes one source, four concept pages, six glossary terms, and one conflict with an older report. The customer's board charter becomes a link to the customer's website.
