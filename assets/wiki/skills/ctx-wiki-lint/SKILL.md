---
name: ctx-wiki-lint
description: 'Curators only: check the health of the team wiki: errors, outdated links and sources, unused pages, and statements that drifted from their source. Use every few weeks or before a release.'
---

# Check the domain wiki

1. Run `ctx wiki check`. Group the results: errors, replaced sources, partly read sources, pages nobody links to.
2. Open each source that has a `url`, when you have access. Compare the page version, or the text when there is no version. List pages that changed or no longer open.
3. Pick ten statements, first from `normative` and `client` sources. Compare each with its source: meaning, strength and conditions. Report any difference with both texts.
4. Look for terms used on several pages without a page or glossary entry, and for contradictions missing from `conflicts.md`.
5. Give the owner a short list ordered by risk, with what you could not check. Fix nothing yet.
6. After the owner chooses, make the fixes with ctx-wiki-ingest. A changed page behind a link becomes a new source that supersedes the old one.

Example: "2 linked pages changed, 1 statement says must where the contract says should, 3 pages rely on the 2025 handbook."
