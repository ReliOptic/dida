# Setting up Dida

Dida files what you drop on your Mac and the photos you pick on your iPhone by date. Both read the same daily brief.

## Mac

Unzip the build for your chip and move Dida to Applications. macOS 12 or later. Betas are ad hoc signed and not notarized, so check where the file came from and its checksum.

Drop files or links on the squirrel, or on the board while it is open. Click the squirrel for the board. Right-click it, or press ⌘, for settings.

| To | Go to |
| --- | --- |
| Add files, a link or a folder | **+** on the board |
| Open the archive in Finder | **···** → **Show in Finder** |
| Sort the open folder by type | **Tidy**, shown when something can be sorted. It sorts at once. |
| Open a day | The large number for today, or a bar for one of the last seven days |
| Connect Google Drive or choose a folder | The bottom row of the board, or **Settings → Storage** |
| Choose how new items are filed | **Settings → Storage → File new items** |
| Collect from folders and services | **···** → **Auto-collect** |
| Change when the brief is saved | **Settings → Daily brief**. 10 PM local time by default. |
| Resize or fade the squirrel and the board | **Settings → Size and opacity** |
| Change movement and sound | **Settings → Character** |

Filing by date uses the day a photo was taken, and the day you added everything else. The same contents are kept once. Google Drive and Auto-collect always file by date.

Dida collects and writes briefs while it is running. Days missed during sleep are caught up the next time. A day with nothing new has no brief. **Close** hides the board and keeps Dida working. **Quit Dida** stops it.

Archives made by earlier versions keep their Korean folder names. Sorting by type keeps using those folders. Dated filing creates `Photos`, `Files` and `Notes and links` beside them.

## Auto-collect

1. Open **···** → **Auto-collect** and choose **Mac folder**, then the kind of item to collect.
2. Choose the folder. Dida takes items added or changed from then on. You can include subfolders and existing items.
3. Dida looks once a minute and copies a file after its size and dates have stayed the same twice in a row, up to three files at a time. **Check now** looks at once.
4. Open a source to pause or disconnect it. Your saved copies stay.

Originals are never moved or deleted. Hidden files, symbolic links, unsupported types and the archive itself are skipped. The arrow in the daily brief shows the original in Finder.

## Google Drive

1. Press **Connect Drive** on the board and choose your account in the browser. Press again while waiting to cancel.
2. Everything you drop after that uploads by itself. Your earlier local archive stays where it is.
3. The bottom row shows **Synced**, or how many items are waiting.

Dida uses the `drive.file` scope, so it can only reach files it made. An upload counts once Drive confirms its size and SHA-256. Tokens are protected by Electron safeStorage and the macOS keychain. **Settings → Storage → Account → Disconnect this device** removes them and leaves your files alone. You can also revoke access in your [Google account](https://myaccount.google.com/connections).

## Ask Dida

Press the bubble under the squirrel, or ⌘/. A link on its own is saved. Press the send button again to stop.

Choose who answers in **Settings → Agent**. Dida finds tools you already have, and can install one and open its sign-in.

| Agent | Needs |
| --- | --- |
| Dida | Nothing. Searches your archive, and shared works if you add them over MCP. |
| Claude, ChatGPT, Grok | The maker's own installer and your account |
| Gemini | The official npm package, checked by hash and run inside Dida, and your account |

- **Read my archive** and **Search the web** are separate switches. Agents cannot write files or approve commands. With reading on, the ChatGPT tool can also read files outside the archive, in a read-only sandbox.
- With **Keep files it makes** on, Dida itself files the text an agent returns.
- Your question, and whatever the switches allow, goes to the service you chose. Dida keeps no record of questions or answers.

## iPhone

iOS 17 or later. From iOS 26 the app uses the system's Liquid Glass. It ships as an Xcode project and builds with Xcode 26 or later.

1. Open `ios/Dida.xcodeproj`, choose your team under Signing & Capabilities, and run it on your phone. Only if you change the bundle ID, create an iOS client in the same Google Cloud project and put the part before `.apps.googleusercontent.com` in `ios/Local.xcconfig`:

   ```xcconfig
   DIDA_CLIENT = 1234567890-example
   ```

2. Allow photo access and connect the same Google account as on your Mac.
3. In **Photos**, clear the ones you don't want and save the rest. Dida copies the original image, which can include its location. Edits and Live Photo video are not included.
4. For a daily reminder, allow notifications in the menu, then add **Check today's photos** to a time-based automation in Shortcuts.
5. Add the **Dida** widget. Tap it for today's brief, or tap an item to open the original.

## Obsidian, Notion and Slack

Drop a single link on Dida without a token to keep its address and a note. To copy the contents regularly, use **Auto-collect**. These are checked every 15 minutes.

| Source | What it copies and needs |
| --- | --- |
| Obsidian | Markdown in the folder you choose and below it |
| Notion | One page shared with an [internal connection](https://www.notion.so/my-integrations) that can read content. Add subpages separately. |
| Slack message | One message, with a token holding the matching scope: `channels:history`, `groups:history`, `im:history` or `mpim:history` |
| Slack channel | Posts and attachment links from the moment you connect. Earlier posts, thread replies and attached files are not copied. |

Edited items are saved as new copies. Copies in Drive do not inherit the permissions of the service they came from.

## Build

Node.js 24. The native glass module needs the Xcode command line tools and the macOS 26 SDK.

```bash
npm ci
```

```bash
npm start
```

`npm run mac` makes a ZIP and a DMG for each chip. Google also requires a `client_secret` for desktop apps, so it is added only at build time. `dist/` and `*oauth*.json` are ignored by Git. Never commit this value. Builds without it work, with Google sign-in off.

```bash
DIDA_GOOGLE_OAUTH="$HOME/Downloads/Dida-Mac-oauth.json" npm run mac
```

The release workflow reads the Actions secret `DIDA_GOOGLE_CLIENT_SECRET`.

## What is tested

`npm test` covers filing, duplicates, retries, briefs, sign-in callbacks and agent permissions. Service responses and agent tools are simulated. CI runs the Mac app on macOS 15 and 26, and the iPhone app and widget in a simulator. Signing in to real Google, Notion and Slack accounts, and photos and notifications on a real iPhone, need checking by hand.
