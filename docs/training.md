# Demo and training

## Explore the demo

`ctx demo` creates a synthetic team called **Export Training** with two personal Git repositories, one for Anna and one for Ben, 25 labeled pairs of synthetic records, and a saved draft in Anna's zone. It prints `root` (the team directory), `workspaces.anna` and `workspaces.ben` (the VS Code workspaces), `device_state` (workspace files and peer maps), and `active` (an example topic for the alignment scan).

To inspect the same evidence without opening an IDE, replace the example paths below with the values printed by the demo. The quotation marks keep paths with spaces intact.

```sh
export CTX_STATE_DIR="/path/from/device_state"
cd "/path/from/root/members/ben"
ctx search "anna:PRD-20261129-0001" --limit 3
ctx alignment --active "/path/from/active" --peer anna --limit 3
node scripts/check_context.js
```

The search resolves the stable record ID. The alignment output shows committed and saved working text when both are available. The checker validates the personal zone. For a guided exercise with finding classification, commits, and stash, follow the practice session below.

## 45–60 minute practice session

The trainer uses the same version of VS Code, Copilot harness and model as the participants. Launch the synthetic workspace with `npm run demo` from the kit. The demo prepares two zones, a saved follow-up draft and the active export topic. Set `CTX_STATE_DIR` to the printed device state on the training device when using the CLI.

| Time | Exercise |
| --- | --- |
| 0–10 min | Open the printed workspace. Find your own zone and the peer’s export notes. Recover one question and its evidence from HANDOFF. In the actual pilot check OneDrive status. |
| 10–25 min | Add a permitted meeting excerpt to your SRC and register, check provenance, review the changes in Source Control and save the commit. Open an earlier version in Timeline. |
| 25–40 min | Prepare two unrelated draft changes. Ask Copilot to recap before you switch items. Approve one scoped commit and one named stash. Restore the right stash and inspect the result. |
| Final 10–20 min | Compare the R1 CSV and XLSX statements. Note both revisions and ask the responsible person. Record the clarified decision with sources, then repeat the routine using VS Code and chat without typing commands. |

### Desk reference

1. Use one active device and one agent session for your zone.
2. Before switching devices, wait for OneDrive sync and verify the expected HEAD and saved files.
3. Keep names and paths stable. Use the record ID when you refer to a colleague’s note.
4. Save corrections as new commits. Review your actual changes and approve the paths you commit or stash.

Readers with access to Git objects can read indexed content, commits and stash. Keep private files outside the synchronized zone. A saved Markdown draft may be visible before you commit it.

At session start, ask “Resume the handoff and check this topic for peer changes.” Before switching, ask “Recap pending changes by topic.” At close, ask “Record the result and sources, run the checker, and prepare my next step.”

### Trainer key

The [labeled fixtures](../fixtures/alignment-pairs.json) use synthetic requirement and meeting evidence. Run alignment with the same active query until coverage is complete. The leading example C01 contrasts CSV and XLSX in the same release. Repeat with S01 (distinct releases), E01 (unknown release), P01 (parallel activity) and U01 (unrelated). Ask participants to point to the exact words and scope that distinguish each outcome.
