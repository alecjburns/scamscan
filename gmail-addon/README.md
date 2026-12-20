# ScamScan for Gmail (Google Workspace add-on)

Adds a **Scan this email** button to the Gmail side panel. Pressing it sends the
open email's sender address, subject and plain-text body (first 6,000
characters, never attachments) once to `POST https://getscamscan.com/api/analyze`
and shows the verdict, confidence, the main concerns, what to do, a suggested
reply and a **See full result** link.

Nothing is read until the button is pressed, and the add-on stores nothing.

| File | Purpose |
| --- | --- |
| `appsscript.json` | Add-on manifest: Gmail contextual trigger, three minimal OAuth scopes, URL allow-list for getscamscan.com |
| `Code.gs` | Cards, the scan action and result rendering (Card Service) |

**Scopes used**

- `gmail.addons.execute` — run as a Gmail add-on.
- `gmail.addons.current.message.readonly` — read only the email that's open, and only while it's open.
- `script.external_request` — call the ScamScan API (restricted by `urlFetchWhitelist` to `https://getscamscan.com/`).

## Install it for yourself (test deployment)

1. Go to <https://script.google.com> signed in with the Google account you use
   for Gmail → **New project**. Rename it "ScamScan for Gmail".
2. **Project Settings** (gear icon) → tick **Show "appsscript.json" manifest
   file in editor**.
3. Back in **Editor**: open `appsscript.json` and replace its contents with this
   folder's `appsscript.json`. Open `Code.gs` and replace its contents with this
   folder's `Code.gs`. Save (⌘S / Ctrl+S).
4. **Deploy** → **Test deployments** → *Application(s): Google Workspace
   Add-on* → **Install** → **Done**.
5. Open Gmail (reload it if it was already open). Open any email, click the
   ScamScan icon in the right-hand side panel, and grant access the first time.
6. Press **Scan this email**.

To update: edit the files in the Apps Script editor and save — the test
deployment always runs the latest saved code. To remove: **Deploy → Test
deployments → Uninstall**.

Logs for failed runs: Apps Script editor → **Executions**.

### Logo

`logoUrl` currently points at a generic Google-hosted shield icon. Before
publishing, host a square PNG (at least 128×128; e.g. reuse
`extension/icons/icon128.png` served from the site at
`https://getscamscan.com/addon-logo.png`) and change `addOns.common.logoUrl`.

## Publish to the Google Workspace Marketplace (later)

A test deployment only works for the account that installed it. To let anyone
install it:

1. **Create a Google Cloud project** at <https://console.cloud.google.com>
   (e.g. "scamscan-gmail-addon"). Note its project *number*.
2. In Apps Script: **Project Settings → Google Cloud Platform (GCP) Project →
   Change project** → paste the project number. (The default hidden project
   can't be published.)
3. In Cloud Console, **APIs & Services → OAuth consent screen**:
   - User type **External**; app name "ScamScan"; support email; logo.
   - App home page `https://getscamscan.com`, privacy policy
     `https://getscamscan.com/privacy`, terms `https://getscamscan.com/terms`.
   - Authorised domain `getscamscan.com` (verify ownership in Google Search
     Console with the same Google account).
   - Add the three scopes listed above.
4. **APIs & Services → Library**: enable **Google Workspace Marketplace SDK**
   (and the Gmail API if prompted).
5. In Apps Script: **Deploy → New deployment → Add-on** → describe it → **Deploy**.
   Copy the **Deployment ID**.
6. Cloud Console → **Google Workspace Marketplace SDK → App Configuration**:
   visibility **Public**, installation **Individual + Admin**, tick **Gmail
   add-on**, paste the Deployment ID, add the same OAuth scopes, developer
   details and links. Then **Store Listing**: name, short and full
   description, category, icons (32×32, 128×128), at least one 1280×800
   screenshot, privacy policy/terms/support URLs → **Publish** (submits for review).
7. **OAuth verification:** submit the consent screen for verification
   (*Publish app* → *Prepare for verification*). Google asks for a short
   YouTube video showing the add-on requesting and using each scope, and a
   written justification. Suggested wording:
   - `gmail.addons.current.message.readonly`: "When the user presses *Scan this
     email*, the add-on reads that one open message's sender address, subject and
     plain-text body and sends it once to ScamScan to check it for scam warning
     signs. Attachments and other emails are never read. Nothing is stored."
   - `script.external_request`: "Sends that text to ScamScan's own API at
     getscamscan.com, the only host allowed."

   `gmail.addons.current.message.readonly` is a *sensitive* (not restricted)
   scope, so no paid security assessment should be needed — but Google decides
   this during review. The privacy policy must describe Gmail data use and
   follow the Google API Services User Data Policy (Limited Use).

Every later change needs a new versioned deployment (**Deploy → Manage
deployments → Edit → New version**); the Marketplace listing picks it up.

## Notes

- Requests come from Google's servers (UrlFetch), so browser CORS rules don't
  apply. They do share Google's outbound IP addresses, which matters for
  ScamScan's per-IP rate limit — see the project notes.
- If ScamScan's rate limit is hit, the card shows the server's message (e.g.
  "Too many scans from your connection — please wait a minute and try again.").
