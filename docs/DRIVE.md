# How Mac and iPhone share files

Both use OAuth clients from one Google Cloud project, the same user account and the `drive.file` scope. The rules below are shared by the [Mac](../desktop/drive.cjs) and [iPhone](../ios/Dida/Drive.swift) code.

## Files and folders

```text
Dida/
  YYYY/MM/DD/
    Photos/
    Files/
    Notes and links/
    Daily brief.md
    daily-brief.json
```

- The collecting device's local calendar decides the day: the date taken for photos, the date added for the rest. A photo without a date uses the day it was added.
- The root is the Dida folder in My Drive with the property `didaRoot=1`. Other folders with the same name are left alone. Folders below it are found by parent ID and name. Trashed items are ignored.
- Up to 0.6 beta 6 the folders were `사진`, `파일` and `노트와 링크`, and the brief was `브리프.md`. Files are found by the properties below, so both layouts can be read.

| Property | Value |
| --- | --- |
| `didaDay` | Local date, `YYYY-MM-DD` |
| `didaRole` | `item` for a saved original, `brief` for the daily brief, `briefData` for `daily-brief.json` |
| `didaKey` | SHA-256 of the uploaded bytes, lowercase hexadecimal |
| `didaSource` | `Mac`, `iPhone`, `Obsidian`, `Notion`, `Slack`, `Link`, `Dida` |

Properties never hold credentials or contents. If a confirmed `item` already has the same contents, the first copy stays. After an upload, the server's `size` and `sha256Checksum` are checked, and only confirmed items enter the brief. Drive does not enforce unique names or properties when two devices write at once, so readers also count each hash once.

## daily-brief.json

Written by Dida and read by the iPhone app, its widget and any tool the user allows. It exists only in the user's own Drive. [Schema and code](../app/archive.js)

```json
{
  "day": "2027-01-02",
  "updatedAt": "2027-01-02T22:00:00-08:00",
  "summary": "12 photos, 2 links",
  "counts": {"photos": 12, "files": 0, "links": 2},
  "items": [{
    "id": "SHA-256", "title": "How squirrels store acorns", "kind": "local", "excerpt": "Scatter hoarding, explained",
    "platformLabel": "example.org", "launchUrl": "https://example.org/"
  }]
}
```

- `counts` is what was collected that day. `kind` is where the original opens: `tiffin`, `drive`, `obsidian`, `notion`, `slack` or `local`. Ordinary web links are `local`.
- `launchUrl` is `https` or `obsidian://open`. Dida supplies titles, addresses and counts. A connected agent only improves the wording of `summary` and `excerpt`.
- A Mac connected to Drive updates this file during the day as items are confirmed. At the set time it also saves `Daily brief.md`, asks the agent for a summary and notifies. If nothing changed, `updatedAt` stays the same and nothing is uploaded.

## iPhone app and widget

The app looks for `didaDay` with `didaRole=briefData`, then for the Markdown `brief` from earlier versions. The app and widget share only today's brief and photo count, through the App Group `group.com.relioptic.dida`. Signing out clears the brief.

| Address | Opens |
| --- | --- |
| `dida://brief?day=today` | Today's brief, the widget's first tap |
| `dida://open?url=…` | An item's original, after checking it is `https` or Obsidian |
| `dida://photos` | Today's photos |

iOS decides when the app may refresh the brief in the background.
