# Git in a synchronized zone

Use the zone’s independent Git repo without a remote. Wait for OneDrive sync before switching devices and compare HEAD and the expected worktree. Inspect staged and unstaged changes separately. Ask before committing the selected changes. Preserve history with new commits. Avoid amend, rebase and hard reset.

For a named stash, show the scoped paths and actual diff, ask, then stash only those paths including selected untracked files. Confirm the stash contents and that only the selected paths became clean. Apply the exact stash after identifying it and keep it until verification. Show conflicts without discarding edits. Initial history is required before stash. Team readers may be able to read Git objects and stash.

Report sync anomalies, preserve accessible WIP in an approved location, and pause writes during recovery. Restore into an isolated path and check bytes, permissions, Git integrity and records before returning to the active zone.
