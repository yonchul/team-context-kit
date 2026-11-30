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

Preview ctx upgrade and show changed blocks and conflicts. The zone owner reviews and commits their upgrade. For ctx offboard, confirm handoff and SharePoint revocation, archive with the same IDs, and check effective permissions at the destination. Keep the release evidence in the approved location.
