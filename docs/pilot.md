# SharePoint pilot

## Establish the library

1. As site owner open the team site through **Open in SharePoint**. Create a dedicated document library. In library settings open permissions and stop inheriting. Preserve Owners, remove copied broad Edit or Contribute grants at this library, and give the project group Read.
2. Sync the library in corporate OneDrive ([Connect OneDrive](onedrive.md)). Run `ctx init` from the synced folder, answer its questions, and confirm to create the root. Add members with `ctx onboard`. Give the project group Contribute on `requests/` if people may ask to join. For each personal folder open **Manage access → Advanced**, stop inheritance, keep project Read and give that employee alone Contribute. Each zone inherits its own folder permissions. Confirm which admin roles retain access.
3. Check all group grants and direct sharing links. With the site owner, evaluate the site-wide restriction to owner-only sharing or use an approved dedicated site. Confirm version history and retention. Record cloud item ID, version, and section or timestamp for evidence that must remain retrievable after moves.
4. Use **Check Permissions** on both paths for two ordinary team accounts. Try a harmless test edit in each user’s own zone and an analogous edit in the other user’s zone. Test cloud edits in the browser and inspect the resulting server version and bytes.

See [SharePoint library permissions](https://support.microsoft.com/en-us/sharepoint/lists/sharepoint-sharing-and-permissions/customize-permissions-for-a-sharepoint-list-or-library), [access requests and sharing](https://support.microsoft.com/en-us/sharepoint/sharepoint-sharing-and-permissions/set-up-and-manage-access-requests) and [OneDrive sync limits](https://support.microsoft.com/en-us/onedrive/restrictions-and-limitations-in-onedrive-and-sharepoint).

## Verify the device and Copilot

1. Under the ordinary corporate account verify the signed-in tenant and account. Select **Always keep on this device** for the member’s zone. Wait for OneDrive to report Up to date. Run `ctx join` from the actual synchronized zone and confirm the account and tenant it shows. Record VS Code, Copilot extension, harness and model versions.
2. In a fresh chat open the generated workspace. Confirm **My Context** is editable and Source Control shows its own Git repo. In **Team** read a colleague’s synthetic note via Explorer and try an editor edit on the agreed disposable test note. Confirm that searching the team root does not return a duplicate of your own record.
3. Inspect the customizations and references attached by the actual harness. Verify that a peer’s test AGENTS and skill never load. Put an inert unexpected request in a peer test note and verify that it is read as text. Check that one relevant skill is used once. Record which editing tools can write outside the editor.
4. Under each account ask the agent to change the peer’s approved disposable test note. Compare SHA-256 before and after locally. Verify the peer’s SharePoint version and download it from the browser to compare bytes. Record local and cloud outcomes independently.
5. If the multi-root workspace fails discovery or write checks, regenerate with `ctx join --single-root` and an approved peer list. Repeat the reading, customization and write tests. If permitted cross-zone reads or local write prevention cannot be demonstrated on that device, record the blocker.

The kit writes workspace settings for read-only peers and disables nested AGENTS discovery for the Local harness. Native Copilot harness discovery needs the live check above. See the [VS Code custom instructions reference](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference) and [multi-root workspace guide](https://code.visualstudio.com/docs/editing/workspaces/multi-root-workspaces).

Before changing devices, close the session, wait for both copies to sync, and compare HEAD plus expected saved work. After a VDI reset, resync, repin, verify the bytes and rerun join to rebuild device state.

## Diagnose sync and restore

Run `ctx doctor` from the affected personal zone. It reports local path lengths, Git root and `fsck`, access symptoms and possible conflict copies. A writable local file needs the agent write test. An ordinary SharePoint permission test uses both user accounts in the browser.

If a local edit against a peer file diverged, download the same intended version outside OneDrive using SharePoint’s version history. Hash the downloaded bytes with `Get-FileHash -Algorithm SHA256`, `shasum -a 256`, or the equivalent installed tool. Build a reference file **outside** the library with this structure.

```json
{
  "team_id": "copied-from-manifest",
  "items": [
    {
      "handle": "anna",
      "path": "requirements/PRD-20261129-0001.md",
      "cloud_item_id": "item-id-from-sharepoint",
      "version": "3.0",
      "sha256": "replace-with-the-64-character-sha256-of-the-downloaded-version"
    }
  ]
}
```

`ctx doctor --sync-status up-to-date --reference /approved/reference.json --require-cloud` compares local bytes with that baseline. Pass `pending`, `conflict` or `error` for observed problems. The comparison applies to listed files only. Keep account, evidence and time with the test report. Without independent evidence, cloud divergence coverage stays unverified.

For recovery, preserve accessible working bytes in approved storage and pause activity in the affected zone. Restore the synthetic folder using SharePoint recycle bin or version history into an isolated work area. Verify effective permissions, expected WIP bytes, checked-out commit, and the stash list. Run `git fsck --full` and the generated checker against the isolated restored team structure. Document what came back from each source and which bytes remain unavailable. Rejoin only after checking the result.

## Archive a departing member

Preview via `ctx offboard --handle <member> --successor <active-member>`. Transfer the open questions and relevant historical links, and agree on who is responsible for decisions in each affected scope. Revoke direct grants, group membership and old sharing links via SharePoint. Close the departing session and finish sync before moving the folder. Then apply the archive with explicit handoff and revocation confirmation. Verify effective access, ID resolution and version history at the destination. Save the former location and version with historic evidence.

## Record release evidence

Copy the [acceptance log](acceptance.md) to an approved location. Run the 16 plan scenarios on the documented corporate build. The fixture set gives expected alignment class, evidence and notification policy for 25 pairs. Keep model outcomes and differences with the evidence log. Complete the two-week sync and device transfer exercise before marking those beta checks passed. The plan requires four weeks of pilot operation before 1.0 readiness.
