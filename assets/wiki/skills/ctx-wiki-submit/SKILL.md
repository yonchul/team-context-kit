---
name: ctx-wiki-submit
description: 'Submit a document, a link, a correction or a useful answer to the team wiki inbox. Use when the owner says "add this to the wiki", or shares reference material the whole team needs.'
---

# Submit to the domain wiki

1. Check that the whole team may see the material. Everyone on the team reads the wiki. Leave restricted material where it is and submit only its link.
2. Look in `../../knowledge/wiki/index.md` for the same document or an earlier version.
3. Apply the table "Team wiki or corporate knowledge base" in `rules/WIKI.md`. If the document belongs in Confluence or the Azure DevOps wiki, say why, insist on storing it there, and submit the link. The owner decides.
4. Copy the file to `../../knowledge/inbox/`. Keep the owner's original where it is.
5. Write a note next to it, `inbox/YYYY-MM-DD-short-name.md`: title, submitted by, file name or link, where it comes from, class, why the team needs it, what it replaces, and any limit on use. Ask the owner what you do not know. For a correction name the page and the source that proves it. For an answer worth keeping include the question, the answer and its citations.
6. Tell the owner which curators process the inbox: `ctx wiki status`. If the owner is a curator, offer ctx-wiki-ingest now.

Write nothing else in `knowledge/`.

Example: "Add this KPI file to the wiki" puts `kpi-handbook.xlsx` and `2026-12-06-kpi-handbook.md` into the inbox.
