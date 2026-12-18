# ScamScan Chrome extension (Manifest V3)

Check a recruiter or job-offer message with ScamScan without leaving the page.

- **Right-click** selected text → **Scan with ScamScan**. The selection opens in the
  toolbar popup (or, where Chrome can't open the popup programmatically, a small
  ScamScan window) and is scanned straight away.
- **Toolbar button** → popup with a textarea (pre-filled with the current page
  selection, if any) and a "Where did they contact you?" select. The source
  defaults to LinkedIn on linkedin.com, Email on Gmail/Outlook, otherwise Other.

Text is sent once to `POST <SITE>/api/analyze` and isn't stored. No analytics, no
remote code, no third-party libraries.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | MV3 manifest (permissions: contextMenus, storage, activeTab, scripting; host access only to the ScamScan origin) |
| `config.js` | `SCAMSCAN_SITE` — the one place the site URL is defined |
| `shared.js` | Constants + contact-source guess shared by worker and UI |
| `background.js` | Service worker: context menu, stashes selection in `chrome.storage.session`, opens popup / fallback window |
| `popup.html`, `result.html` | Toolbar popup and the fallback window (same UI) |
| `scan.js`, `scan.css` | Scan UI logic and styles |
| `icons/` | 16/32/48/128 PNG icons |
| `tools/make_icons.py` | Regenerates the icons (Python stdlib only) |

## Load it unpacked (development)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and choose this `extension/` folder.
4. Pin ScamScan from the puzzle-piece menu. After editing files, press the
   reload icon on the extension's card.

## Changing the site URL (custom domain)

1. Edit `SCAMSCAN_SITE` in `config.js`.
2. Update `host_permissions` in `manifest.json` to the same origin, e.g.
   `"https://scamscan.example/*"` (manifests can't read JS constants).
3. Bump `version` in `manifest.json` before uploading a new build.

## Package for the Chrome Web Store

Zip the **contents** of this folder (manifest.json must be at the zip root),
leaving out the dev-only `tools/` folder and this README if you like:

```sh
cd extension
zip -r ../scamscan-extension.zip . -x "tools/*" "README.md" ".*"
```

Then upload `scamscan-extension.zip` in the
[Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
For the listing you'll need: a 128×128 icon (`icons/icon128.png`), at least one
1280×800 screenshot, a privacy-policy URL, and permission justifications:

- **contextMenus** — adds "Scan with ScamScan" for selected text.
- **activeTab / scripting** — reads the current selection only when the user opens the popup or uses the menu.
- **storage** — passes the selected text from the menu to the popup (session storage, cleared on browser exit).
- **Host permission** — sends the message to the ScamScan API for analysis.

Data-use disclosure: the extension sends user-provided text to ScamScan for
analysis; it does not collect browsing history, analytics, or personal data.

## Regenerating icons

```sh
python3 extension/tools/make_icons.py
```
