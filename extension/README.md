# ScamScan browser extension (Manifest V3 — Chrome, Edge, Firefox)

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
| `tools/build.py` | Builds the Chrome, Edge and Firefox zips into `dist/` (Python stdlib only) |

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

## Build the store packages

One source tree, three zips:

```sh
python3 extension/tools/build.py
```

This writes (to `extension/dist/`, which is git-ignored):

| Zip | Contents |
| --- | --- |
| `scamscan-chrome.zip` | The source files as they are. |
| `scamscan-edge.zip` | Identical to the Chrome zip — Edge runs the same Chromium MV3 package. |
| `scamscan-firefox.zip` | Same files, except `manifest.json` (see below) and `background.js` with its `importScripts(...)` line removed. |

Every zip leaves out `tools/`, `dist/`, `README.md` and dotfiles, with
`manifest.json` at the zip root. Bump `version` in `manifest.json` before each
store upload; the build reuses it for all three.

**What changes for Firefox** (done by the build — don't hand-edit a copy):

- `background.service_worker` → `background.scripts: ["config.js", "shared.js", "background.js"]`.
  Firefox has no extension service workers, and `importScripts` doesn't exist
  in its background pages, so the two helper files load via the manifest instead.
- `browser_specific_settings.gecko.id` = `scamscan@getscamscan.com` (permanent
  once published — never change it).
- `strict_min_version` = `140.0`: the first release with the built-in
  data-collection consent (`data_collection_permissions`), which AMO requires for
  new extensions. Everything else the extension uses is older: `storage.session`
  (115), `scripting` (102), `contextMenus`, `action.openPopup` (wrapped in
  try/catch with a window fallback anyway), and MV3 host permissions granted at
  install (127).
- `data_collection_permissions.required` = `websiteContent`,
  `personalCommunications` — the selected message text sent for analysis.

No code changes were needed for Edge or Firefox: Firefox MV3 supports the
promise-returning `chrome.*` namespace the code already uses.

To test Firefox locally: `about:debugging#/runtime/this-firefox` → **Load
Temporary Add-on…** → pick `manifest.json` inside an unzipped
`scamscan-firefox.zip`. Optional lint (downloads Mozilla's `web-ext`):
`npx web-ext lint --source-dir <unzipped folder>`.

## Store submissions

All three stores ask for broadly the same things. Reuse these answers.

- **Privacy policy URL:** `https://getscamscan.com/privacy`
- **Single purpose:** Checks a recruiter or job-offer message the user selects or
  pastes for job-scam warning signs and shows a risk verdict.
- **Permission justifications** (same text as `launch-kit/LAUNCH_KIT.md` §4):
  - `contextMenus`: adds the "Scan with ScamScan" right-click item for selected text.
  - `storage`: passes the selected text from the right-click menu to the
    extension's own result window for a few seconds; it's cleared as soon as it's read.
  - `activeTab`: reads the text the user has highlighted on the current tab, only
    when they open the extension.
  - `scripting`: runs a one-line function on the current tab to get the
    highlighted text (`window.getSelection()`), only when the user opens the extension.
  - Host permission `https://getscamscan.com/*`: sends the message to ScamScan's
    own server for analysis.
  - **Remote code:** none.
- **Data use:** only the message text the user chooses to scan ("website
  content"); not sold, not used for unrelated purposes, not used for
  creditworthiness or lending. No analytics, no account.
- **Assets:** 128×128 icon `launch-kit/store-icon-128.png` (or `icons/icon128.png`),
  screenshot `launch-kit/store-screenshot-1280x800.png`.

### Chrome Web Store

Upload `dist/scamscan-chrome.zip` in the
[Developer Dashboard](https://chrome.google.com/webstore/devconsole) and fill the
Privacy practices tab with the answers above (tick **Website content** only).

### Microsoft Edge Add-ons

1. Register (free) at [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview)
   with a Microsoft account → **Microsoft Edge** → **Create new extension**.
2. Upload `dist/scamscan-edge.zip`. Don't add an `update_url` to the manifest —
   Edge rejects packages that point at another update server.
3. **Availability:** Public, all markets.
4. **Properties:** category (Productivity), privacy policy URL — Partner Center
   requires one because the extension sends user content to a server — and
   website/support URL `https://getscamscan.com` (or `/contact`).
5. **Store listing (English):** description (reuse the Chrome copy), the 128×128
   logo (Edge also accepts a 300×300 logo), at least one screenshot (1280×800 or
   640×480), optional promo tiles (440×280 small, 1400×560 large).
6. **Submit:** add notes for certification, e.g. "Select text on any page,
   right-click → Scan with ScamScan, or open the toolbar popup and paste a
   message. No login needed." Certification typically takes up to a few business
   days.

### Firefox Add-ons (addons.mozilla.org)

1. Create a developer account at the
   [AMO Developer Hub](https://addons.mozilla.org/developers/) (free, needs 2FA).
2. **Submit a New Add-on** → **On this site** (listed) → upload
   `dist/scamscan-firefox.zip`. Platform: Firefox desktop (the right-click menu
   isn't available on Firefox for Android).
3. **Source code:** answer **No** — nothing is minified, bundled or generated.
4. **Listing:** name, summary (≤ 250 chars), description, category (Privacy &
   Security or Other), support site/email, licence, privacy policy
   (`https://getscamscan.com/privacy` — paste the text or link it), screenshots.
5. **Data collection:** AMO reads the declaration from the manifest
   (`data_collection_permissions`) and Firefox shows it to users at install:
   *website content* and *personal communications* (the message text sent for
   analysis), required for the extension to work. Make sure the listing and the
   privacy policy say the same thing: sent once, not stored, no analytics.
6. **Notes to reviewer:** explain each permission (list above) and that the only
   network request is `POST https://getscamscan.com/api/analyze` with the text
   the user chose to scan.
7. Every new version needs a higher `version` in `manifest.json`; the gecko id
   must stay `scamscan@getscamscan.com`.

## Regenerating icons

```sh
python3 extension/tools/make_icons.py
```
