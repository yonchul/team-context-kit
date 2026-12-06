---
name: ctx-wiki-ingest
description: 'Curators only: process documents and links into the team wiki. Use when the owner wants to add a document or a link to the wiki, work through its inbox, or correct a page.'
---

# Build the domain wiki

Follow `rules/WIKI.md` and the extra rules that `ctx wiki start` prints. Work on one document at a time.

1. Run `ctx wiki start`. If another curator is working, stop and tell the owner. Use `--take-over` only when the owner confirms that the other session is over. With SharePoint, wait for the owner to confirm that OneDrive is Up to date, then run `ctx wiki status`: it must name the owner.
2. Agree with the owner what to process. Look in `wiki/index.md` for the same document or an earlier version.
3. Apply the table "Team wiki or corporate knowledge base". Insist when the document belongs elsewhere. The owner decides.
4. Read the material.
   - File: use your own tools and skills for its format. Read all of it. For a spreadsheet keep the values and the formulas. If you cannot open it, say so and ask for another format. Never guess the content.
   - Link: use an approved MCP server for Confluence or Azure DevOps, or your web tool for a public page. Read only that page, not the pages it links to. Record the URL, the page version and the date. If you have no access, ask the owner to export the page.
   - Before you store the text of a page with limited access, ask whether the whole team may see it. If not, use mode `link` with a description the owner approves.
5. Write `source.md`. Move the file from `inbox/` to `originals/` and record its SHA-256. A long document goes section by section, with the progress in `coverage_notes`.
6. Before writing pages, tell the owner the main points, the new terms, and what contradicts existing pages. Ask what matters most.
7. Make the smallest set of edits: update pages that exist, add a page for a new concept, and link it from `overview.md` or another page. Update `glossary.md` and `conflicts.md`. When a source replaces an older one, go through every page that cites the old one.
8. Run `ctx wiki check` and fix every error. The check proves that a citation exists. Reread each new statement against its source yourself.
9. Run `ctx wiki finish` without `--yes`. Show the owner the changed pages, the warnings and the Review ID. After the owner approves, run `ctx wiki finish --yes --review-id ID --message "what was added"`. Delete the processed notes from `inbox/`.

To drop the session, preview `ctx wiki cancel`, and after the owner approves repeat it with `--yes --review-id ID`.

Example: a KPI handbook becomes one source, four concept pages, six glossary terms, and one conflict with an older report.
