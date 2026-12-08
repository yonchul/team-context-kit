# Replace or cover a teammate

What to do when somebody leaves, is replaced, or is away for a while. The administrator runs one command at the start and one at the end, in the team folder. The people themselves only talk to their assistant.

| Situation | Start | End |
| --- | --- | --- |
| A replacement works alongside for a while | `ctx transition` | `ctx offboard` on the last day |
| Somebody left suddenly, the successor is known | | `ctx offboard`, and pick the successor. For a new person, run `ctx transition` first |
| Somebody left, the successor comes later | `ctx offboard`, **Nobody yet** | `ctx transition` when you have a person |
| Leave or illness, a teammate covers | `ctx transition`, **For a while** | `ctx transition`, **End it** |
| The covered person does not come back | | `ctx offboard` |
| Nobody continues the work | | `ctx offboard`, **The work is finished** |

## Start

`ctx transition` asks whose work is handed over, who takes over, and whether it is for good or for a while. A new person is added in the same step, with the same roles suggested, and you get the message to send and the SharePoint grant as in `ctx onboard`.

## While both work

- Each person writes only in their own folder. Nothing is copied yet, so there is never a second version of a record.
- The person who leaves can ask: "Prepare my handover". The assistant asks about what is not written down yet and saves it.
- The successor's assistant gives a briefing from the other folder. To change something there, the successor writes a new record that replaces it.
- The person who leaves decides their topics until the last day. A temporary cover decides them too only if you allow it.

## Finish

1. Check that OneDrive of the person who leaves shows **Up to date**, and remove their SharePoint access.
2. Run `ctx offboard`. It already knows the successor. The folder moves to `archive/`, and the decision topics and the wiki curator role pass on.
3. In the next chat the successor's assistant asks whether to take over the records. After a yes it copies them into the successor's folder as one commit and helps merge the state, handoff and open questions.

The originals stay in `archive/`, so it remains visible who wrote what, and earlier links keep working. A record the successor already replaced becomes superseded; if the replacement is still a draft, the original stays current.

Until somebody has taken over, the records stay in everyone's comparisons. `ctx status` in the team folder shows open handovers and topics without an active decision owner.

## Limits

- Whatever was not written down or not synced by the person who left cannot be passed on. Git stashes stay in the archived folder.
- The kit cannot change SharePoint permissions. It prints the steps.
- A person who was archived cannot be made active again. Use a transition **for a while** for an absence.

## Scripts and agents

```sh
ctx transition --from anna --display-name "Olha Test" --email olha@acme.test --yes
ctx transition --from anna --to ben --temporary --decide --yes
ctx transition --from anna --end --yes
ctx offboard --handle anna --confirm-revocation --yes
ctx takeover --from anna --yes    # in the successor's folder
```
