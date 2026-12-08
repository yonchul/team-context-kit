---
name: ctx-admin
description: Set up a team-context library and personal zones, diagnose sync, upgrade templates, or archive a member.
---

# Administer team context

Use from the installed kit with Node.js and Git. Read the setup guide (docs/setup.md) and the pilot guide (docs/pilot.md) in the kit. The setup commands ask their own questions in a terminal. When you run them for the owner, ask the owner each answer and pass it as a flag; do not invent names, emails, roles or decision owners. Never write the manifest or a roster by hand.

- New team: ask for the name, storage (SharePoint library address and tenant, or local), glossary keys and approved assistants, and whether the owner is a member. Run ctx init with those flags without --yes, show the summary, and apply with --yes after the owner approves.
- Teammates: run ctx onboard with --display-name, --email and --role for one person at a time. Show the summary, apply with the owner's approval, and pass on the printed SharePoint grant and message. List access requests with ctx onboard and approve or decline them by handle only when the owner says so.
- Glossary, assistants and decision owners: ctx team with the matching flags.

Use the real synchronized folder for ctx join. The member confirms the signed-in account and tenant it shows. Check the two-account test in the pilot guide. For doctor, collect OneDrive status and an independent cloud version checksum when validating a local divergence.

To upgrade the team: run ctx status in the team folder. It checks GitHub for the latest kit (the only command that goes online; pass --offline to skip). Install the new kit with npm install -g github:yonchul/team-context-kit, then run ctx upgrade --team, show the summary, and apply with --yes after the owner approves. It updates the manifest and the team copy of the kit in .ctx/kit. Members do nothing: their agent finds the new version with ctx status at the start of the next session, previews ctx upgrade in their zone, and commits it on its own after the zone owner approves. Follow the rollout with ctx status in the team folder. To replace somebody or cover an absence, use ctx transition; when somebody leaves, ctx offboard. See the transition guide (docs/transition.md). Before ctx offboard on SharePoint, confirm with the owner that the last changes are synced and access is removed. Then check effective permissions at the destination. Keep the release evidence in the approved location.
