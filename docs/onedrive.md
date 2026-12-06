# Connect OneDrive

The kit works with a SharePoint document library that OneDrive syncs to your computer. Before `ctx init` or `ctx join`, every person needs that library on their computer as an ordinary folder. This guide shows how on a corporate Mac, a Windows computer and a Windows virtual desktop (VDI).

Placeholders used below:

| Placeholder | Meaning | Example |
| --- | --- | --- |
| `<Organization>` | Your organization's name as OneDrive shows it | `Contoso` |
| `<Site>` | The SharePoint site that holds the team library | `Billing Project` |
| `<Library>` | The team library | `Team Context` |
| `<team-folder>` | The folder `ctx init` created inside the library | `acme-billing` |

- [Before you start](#before-you-start)
- [Corporate Mac](#corporate-mac)
- [Windows](#windows)
- [Windows virtual desktop (VDI)](#windows-virtual-desktop-vdi)
- [Find the folder for ctx](#find-the-folder-for-ctx)
- [Troubleshooting](#troubleshooting)

## Before you start

- **Ask the administrator for the library link.** It looks like `https://<organization>.sharepoint.com/sites/<Site>/<Library>`. Open it in a browser and sign in with your work account to check that you can see it.
- **Write access is set by hand.** The kit cannot change SharePoint permissions. The administrator gives each person **Contribute** on their own folder `members/<short-name>`, as the kit prints in `ctx onboard`. Without it you can read but not save, and OneDrive reports sync errors in your folder.
- **Use your work account only.** OneDrive must be signed in with the account the administrator registered for you. `ctx join` asks you to confirm it.

## Corporate Mac

### 1. Install OneDrive

Check whether OneDrive is already installed:

```sh
ls -d /Applications/OneDrive.app
```

If it is missing, install it from your organization's software portal, such as **Company Portal** or **Self Service**. Use the Mac App Store only if your organization allows it. On a managed Mac, IT may have to install it for you.

### 2. Start OneDrive and sign in

```sh
open -a OneDrive
```

A cloud icon appears in the menu bar at the top of the screen. If OneDrive asks you to sign in, use your work email and complete your organization's sign-in, including multi-factor authentication. If it is already running without an account, click the cloud icon, open **Settings**, then **Account**, and choose **Add an account**.

When setup asks for a location, keep the default. If macOS asks to allow the OneDrive extension or file access, allow it, or ask IT if the setting is locked.

### 3. Check that OneDrive is running and connected

```sh
pgrep -x OneDrive
ls ~/Library/CloudStorage/
```

The first command prints a process number when OneDrive is running. The second command lists the folders OneDrive manages, such as:

```text
OneDrive-<Organization>
```

If `~/Library/CloudStorage/` does not exist or is empty, OneDrive is not signed in yet: return to step 2. See [Troubleshooting](#troubleshooting) for other cases.

### 4. Add the team library to your computer

Open the library link in a browser and use one of these buttons on the library's toolbar:

- **Sync.** The browser asks to open OneDrive. Allow it. The library appears in `~/Library/CloudStorage/OneDrive-SharedLibraries-<Organization>/<Site> - <Library>/`.
- **Add shortcut to My files.** Use it if **Sync** is not shown. The library appears in `~/Library/CloudStorage/OneDrive-<Organization>/<Library>/`.

In Finder, the library appears under **Locations** in the sidebar. Wait until the OneDrive icon in the menu bar shows that files are up to date.

### 5. Keep your folder on this Mac

The kit keeps a Git repository in your personal folder, so its files must be stored on the Mac, not only in the cloud. In Finder, open the library, then `<team-folder>/members/`. Control-click your folder and choose **Always Keep on This Device**. Wait until its icon shows a filled check mark.

Teammates' folders can stay cloud-only. OneDrive downloads a file when you or the assistant open it.

### 6. Allow Terminal to read the folder

Open Terminal and list the library:

```sh
ls ~/Library/CloudStorage/
```

If macOS asks whether Terminal may access files, choose **Allow**. If you see `Operation not permitted`, open **System Settings**, then **Privacy & Security**, and allow Terminal under **Files and Folders**. If the setting is locked on your Mac, ask IT.

Your Mac is ready. Continue with [Find the folder for ctx](#find-the-folder-for-ctx).

## Windows

OneDrive is part of Windows. Sign in from the cloud icon in the notification area with your work account. Then open the library link in a browser:

- **Sync** puts the library in `C:\Users\<you>\<Organization>\<Site> - <Library>\`.
- **Add shortcut to My files** puts it in `C:\Users\<you>\OneDrive - <Organization>\<Library>\`.

In File Explorer, right-click your folder `<team-folder>\members\<short-name>` and choose **Always keep on this device**. Wait until it shows a filled green check mark. The kit sets Git's `core.longpaths` on Windows, but keep the library name short: deep paths can still exceed Windows limits.

## Windows virtual desktop (VDI)

A virtual desktop works like Windows, with two extra checks for IT:

- **Persistent files.** On a non-persistent desktop, local files can be deleted when you sign out. Your folder holds a Git repository, so OneDrive's local copy must survive sign-out, for example through a profile container. Otherwise each session downloads the folder again, and uncommitted work that has not finished syncing can be lost.
- **Tools in the image.** Node.js 22, Git and VS Code with GitHub Copilot must be available on the virtual desktop, not only on your physical computer.

Before working, wait until OneDrive shows **Up to date**. Before signing out, wait for it again.

## Find the folder for ctx

Members usually need no path: `ctx join` run in any terminal finds the team in the folders OneDrive syncs and asks **Is this your team?**. The administrator needs the path for `ctx init`, and a member needs it only when `ctx join` finds nothing.

- **Mac.** In Finder, open the library, hold **Option**, open the **View** menu and choose **Show Path Bar**. Control-click the folder in the path bar and choose **Copy as Pathname**. You can also drag the folder into the Terminal window to paste its path.
- **Windows.** In File Explorer, right-click the folder and choose **Copy as path**.

Paths often contain spaces, so keep the quotation marks:

```sh
cd ~/"Library/CloudStorage/OneDrive-SharedLibraries-<Organization>/<Site> - <Library>/<team-folder>/members/<short-name>"
ctx join
```

Keep `~/` outside the quotation marks, or paste the full path that starts with `/Users/`. The administrator runs `ctx init` in the library folder itself. Members run `ctx join` anywhere, or in their own folder. [Set up a team](setup.md)

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `~/Library/CloudStorage/` is missing on a Mac | OneDrive is not running or not signed in. Run `open -a OneDrive` and sign in. Older OneDrive versions sync to `~/OneDrive - <Organization>` instead; find it with `find ~ -maxdepth 2 -iname "*onedrive*"`. |
| `pgrep -x OneDrive` prints nothing | OneDrive is not running. Start it with `open -a OneDrive`. If it closes again, update or reinstall it from the software portal. |
| The library has no **Sync** button | Use **Add shortcut to My files**. If neither is shown, your organization may block syncing this library or this device. Ask IT. |
| OneDrive refuses to sign in or sync on this device | Many organizations allow sync only on managed devices. Ask IT whether your computer is enrolled. |
| `Operation not permitted` in Terminal | Allow Terminal under **System Settings**, **Privacy & Security**, **Files and Folders**. |
| You can read your folder but saving fails, or OneDrive shows sync errors | You lack **Contribute** on `members/<short-name>`. Ask the administrator to grant it in SharePoint. |
| `ctx join` says the zone is missing on this device | Your folder is not downloaded yet. Choose **Always keep on this device** and wait for **Up to date**. |
| `ctx join` reports a different account or tenant | OneDrive is signed in with another account. Sign in with the work account the administrator registered for you. |
