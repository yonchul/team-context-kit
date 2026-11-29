# Changelog

## 1.0.0-beta.1

- Bootstrap and administer one Markdown and Git zone per member, with device-local VS Code workspaces.
- Ship seven English skills, portable record templates, a standalone checker, and synthetic training fixtures.
- Review saved peer records and Git revisions with resumable coverage. Validate finding quotations and preserve one finding per record pair.
- Preview managed Markdown upgrades and support a checklist-driven SharePoint pilot and recovery procedure.
- Archive finished records with `ctx archive`. The command lists candidates by lifecycle status rather than age, holds back records cited by current work, and flags long-unreviewed records for owner review (`last_reviewed`). Only finished records move, and records that current work cites by ID or by link stay in place. Moves keep IDs and registers intact and update Markdown and Obsidian links, keeping percent-encoded file names encoded. Search and alignment rank archived and retired records after current ones and label their tier, the workspace leaves `archive/` out of editor search, and a finding that reopens while archived returns to `findings/`.
- `ctx upgrade` also refreshes the standalone checker in `scripts/`. It records a baseline for each checker file. In zones created before baselines, it replaces only files that an earlier build shipped. Any other installed copy is reported as a conflict until `--replace-checker` is given.
- Use JSON for kit configuration, state, and record metadata, with zero npm dependencies. Include a one-time converter for existing YAML zones.

### Fixed

- Reading a peer's Git history no longer runs a `gpg.program` from the peer's `.git/config` (`log.showSignature` is disabled), and `status` ignores submodules.
- With an active topic, alignment counts peer records that match no key, reference or term as covered (`coverage.unmatched`) instead of paging every peer record. Each topic, including the scan without one, keeps its own cursor in `peers-seen.json` (up to 50 per peer), so returning to a topic continues from its own history and still reports deletions that another topic filtered out. A new topic starts full coverage. Cursors from earlier builds are split into the completed scan under its `topic` and any scan in progress under its `pending.topic`, so an interrupted first scan resumes instead of repeating its first page. A `related` link matches without an active record ID.
- Search, alignment and finding checks keep working for remaining members after a peer is archived.
- A finding no longer reopens when an unrelated section of a cited record changes; only the cited passage, scope keys and draft or deletion state are material. Subjects saved with the earlier fingerprint still match, including after an unrelated edit, by rebuilding it from the revisions stored with the subject. Those revisions may hold YAML metadata from before the JSON migration, with single- or double-quoted values decoded or the record under an earlier path, which is found by its stable ID; an unreadable revision no longer stops the check, and move to `fingerprint_version: 2` without reopening.
