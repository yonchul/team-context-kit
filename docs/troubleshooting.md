# Troubleshooting

| Symptom | Check |
| --- | --- |
| OneDrive does not sync, or the library folder is missing | Follow [Connect OneDrive](onedrive.md#troubleshooting) for Mac, Windows and VDI. |
| The kit cannot find the team or member | Run from the personal zone or supply the actual synced team path through `--root` and the member's `--handle`. Compare with `manifest.json`. |
| A command says to run `ctx upgrade` first, or to wait for OneDrive | Run `ctx status` in your folder and follow its next step. Waiting means OneDrive has not delivered the team's new kit in `.ctx/kit` yet. |
| The peer map is missing or points to an old path | Rerun join from the current synced root and use the same `CTX_STATE_DIR` as the workspace. |
| A peer note is missing or marked unknown | Check library permissions, local availability, and OneDrive status. An unavailable Git copy or unopened placeholder can leave coverage incomplete. |
| Git reports conflict copies or fails an integrity check | Preserve accessible work, pause writes, and run `ctx doctor`. Use an isolated restore before resuming from a recovered copy. |
| A workspace shows a peer's agent instructions or permits a peer edit | Regenerate with `--single-root` and repeat the two-account checks with approved peer paths. |
| A decision fails validation | Confirm the decision scope, recorded approver, referenced SRC, and precise decision locator. Use the appropriate status for the evidence available. |

For sync divergence or restores, the [pilot guide](pilot.md#diagnose-sync-and-restore) shows how to compare a local file with an independently downloaded SharePoint revision.
