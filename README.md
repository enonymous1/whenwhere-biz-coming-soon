# When&Where.biz — Coming Soon

The coming-soon page for When&Where.biz: weddings, celebrations, and
drone light shows across Charlottesville and Central Virginia. It was
the placeholder that held `whenwhere.biz` until the full site launched
on 2026-12-01 — one page, one job: collect emails for the launch list.
It still does that job at its project URL.

**Live:** <https://enonymous1.github.io/whenwhere-biz-coming-soon/>
— GitHub Pages, deployed from this repo (see
[Deployment](#deployment)).

## What is on the page

- **One theme — Night & Gold** — night navy `#060a1a` + gold
  `#d9a441`, the same design system as the main site and the drone
  light shows page. The page follows the visitor's system: the night
  rendering in dark mode, warm ivory in light mode.
- **WHEN&WHERE wordmark, "Coming Soon" headline, one line** covering
  weddings, celebrations, and drone light shows in Charlottesville
  and Central Virginia.
- **A single email signup** — one field, one button ("Notify Me").
  Submitting POSTs the address to an Apps Script Web app that
  appends it to a private Google Sheet — the launch list (see
  [Launch-list setup](docs/LAUNCH-LIST-SETUP.md)). The page confirms
  with "You're on the list"; on a failed send it says so and keeps
  the form up so the visitor can retry.
- **A twinkling points-of-light canvas** behind the content — stars
  on the navy night, faint gold dust on the ivory light theme. It
  respects `prefers-reduced-motion` (a single still frame). Behind
  it sits a pure-CSS starfield fallback (three tiled layers, gold
  via the theme variables) that shows only when the canvas is not
  running — JS off, or `getContext()` failed — so the sky is never
  empty; the canvas hides it by adding `has-sky` to `<html>` once
  it is drawing. The sky is playful, too: moving the mouse eases
  the field a few px toward the cursor (larger stars shift more,
  for depth) and brightens the stars near it; clicking or tapping
  anywhere that is not the form, the button, or a link sends a
  shooting star streaking from that spot (at most three at once).
  Both are skipped under `prefers-reduced-motion`.
- **GoatCounter analytics** — one async script in `<head>` reports
  each page view (path, title, referrer) to
  https://whenwherebiz.goatcounter.com. No cookies, no personal
  data, nothing shown on the page. See [Analytics](#analytics).

## Screenshots

The current shots live in `screenshots/` — one set, always the live
page: `desktop.png` (1440×900) and `mobile.png` (390×844), dark mode,
plus the same two viewports in light mode (`desktop-light.png`,
`mobile-light.png`) for comparison. `manifest.json` next to them
records the commit they were taken at; a set is stale when a commit
touching `index.html`, `style.css`, `app.js`, or `config.js` is newer
than that commit. Superseded shots move to `screenshots/archive/`
under their original names — the top level is always the current
page. The set is kept current automatically after each deploy (see
`screenshots/README.md`); re-shoot by hand with:

```bash
node tools/shoot-screenshots.mjs
```

(needs Node 20+ and a Chrome/Chromium binary; see
`screenshots/README.md` for the full convention, including shooting
the live URL with `--url`.)

Desktop:

![Coming Soon on desktop — the wordmark, headline, and single email signup](screenshots/desktop.png)

Desktop, light mode — the same page in warm ivory:

![Coming Soon on desktop, light mode — the same page in warm ivory](screenshots/desktop-light.png)

Mobile — the form stacks, the button goes full-width, and the email
field centers:

<img src="screenshots/mobile.png" width="390" alt="Coming Soon on mobile — the same page, form stacked and button full-width">

Mobile, light mode:

<img src="screenshots/mobile-light.png" width="390" alt="Coming Soon on mobile, light mode — the same page in warm ivory">

## Launch-list setup

Full step-by-step instructions — private Sheet, Apps Script
deployment, testing, and troubleshooting — are in
[docs/LAUNCH-LIST-SETUP.md](docs/LAUNCH-LIST-SETUP.md). The short
version: create a new private Google Sheet, paste the four
`apps-script/*.gs` files into its Apps Script editor, deploy it as
a Web app (Execute as: Me, Who has access: Anyone), paste the Web
app URL as `LAUNCH_LIST_ENDPOINT` in `WHENWHERE_CONFIG` in
`config.js`, push once. After that, every signup lands as a row in
the Sheet — `Submitted | Email`, deduped by address — and the list
is yours to export when launch time comes.

Wire the endpoint before pushing: with `LAUNCH_LIST_ENDPOINT`
still blank, the form tells visitors signups aren't open yet
instead of silently dropping their email. The URL goes in two
places that must stay in sync: `LAUNCH_LIST_ENDPOINT` in
`WHENWHERE_CONFIG` (the JavaScript path) and the form's `action`
(the no-JavaScript fallback, which posts straight to the same
endpoint). A signup that takes longer than 15 seconds reports
"That's taking too long" and can be retried — the server dedups,
so a retry never creates a second row.

**How the list stays private.** The Sheet itself is private —
Share set to Restricted, just you (plus anyone you explicitly add
as an Editor) — and it is never published to the web. The Web app
is public only in the sense that anyone can POST an email to it:
it runs as you ("Execute as: Me"), and it only ever appends one
address to your Sheet — it answers plain `'ok'` and never shows
the list, so a visitor can never read anyone else's address. Each
signup stores just a timestamp and the email — no name, no
message, no tracking — and a repeat signup still gets "You're on
the list" with no second row, so the endpoint never reveals
whether an address was already on it. Each new signup gets one
confirmation email from your Gmail (on by default); if the signup
wasn't theirs, or they want off the list, they reply and you
delete their row — that is the unsubscribe until the launch mail
tool takes over. At launch, export the Sheet to CSV and import it
into whatever sends the launch email.

How one signup travels:

```mermaid
flowchart TB
    V[Visitor enters email, clicks Notify Me] --> P[POST to the Apps Script Web app]
    P --> D{Address already in the Sheet?}
    D -- Yes --> O[Return ok — no second row]
    D -- No --> S[Append Submitted · Email to the Sheet]
    S --> E[Send confirmation email to the visitor<br/>and notify email to the owner, if set]
    E --> T[Return ok → page shows You're on the list]
    O --> T
```

## Analytics

Page views are counted by [GoatCounter](https://www.goatcounter.com)
(free, no cookies, no personal data). One async script in `<head>`
reports each view — path, page title, referrer — to the dashboard at
https://whenwherebiz.goatcounter.com. The `src` is explicit `https`
(not protocol-relative) so the script loads over HTTPS even if the
page is ever served over plain HTTP. GoatCounter deliberately does
not count visits from localhost, so opening the page locally while
developing never pollutes the stats; to verify the count fires from
a local copy, set `window.goatcounter = { allow_local: true }` before
the script in a test copy only (never in the real page). The signup
count itself lives in the launch-list Sheet — the dashboard's visitor
count next to it is the conversion rate.

## Deployment

Hosted on GitHub Pages via GitHub Actions — free, fast, versioned in
git, and no backend server needed. The workflow
(`.github/workflows/pages.yml`) deploys the page on every push to
`main`. There is no build step: what is committed is what goes live.
Both workflows (deploy + the screenshots refresh) are documented in
[docs/workflows.md](docs/workflows.md).

**One-time setup:**

1. Create an EMPTY public repo, e.g.
   `enonymous1/whenwhere-biz-coming-soon`.
2. Upload this folder's contents (including `.github/`,
   `apps-script/`, and `docs/`) to its root.
3. Repo → **Settings → Pages → Build and deployment → Source: GitHub
   Actions** → Save. (Not "Deploy from a branch".)
4. Push to `main`. Watch the run under the repo's **Actions** tab;
   it takes ~1–2 minutes. The live URL is
   `https://enonymous1.github.io/whenwhere-biz-coming-soon/` — that
   is the link to share for the demo.

**Updating the page:** edit the relevant file (`index.html`,
`style.css`, `config.js`, or `app.js`) and push. Copy changes do
not need a redeploy of anything else — the page is static, and the
launch list lives in the Sheet, not the repo.

## Custom domain

`whenwhere.biz` used to serve this page — the domain is held at
Wix (registrar Tucows, DNS managed in Wix), and the move from Wix
to GitHub Pages is what this repo's `CNAME` file + DNS records did.
Full step-by-step, including troubleshooting, is in
[docs/CUSTOM-DOMAIN.md](docs/CUSTOM-DOMAIN.md). The shape of it:

- The repo carried a `CNAME` file with `whenwhere.biz` — that is
  what told GitHub the domain belonged to this page (until the
  domain moved to the main site on 2026-12-01).
- In Wix (**Settings → Domains → `whenwhere.biz` → DNS records**,
  or Advanced), the records that pointed the domain at Wix were
  replaced with GitHub's Pages addresses:

  | Host | Type | Value |
  | --- | --- | --- |
  | `@` | A | `185.199.108.153` |
  | `@` | A | `185.199.109.153` |
  | `@` | A | `185.199.110.153` |
  | `@` | A | `185.199.111.153` |
  | `www` | CNAME | `enonymous1.github.io` |

  Mail and verification records (MX, TXT) were left alone; only
  the records that serve the website changed.
- Once the DNS resolved to GitHub, **Enforce HTTPS** was turned on
  in the repo's **Settings → Pages**; GitHub provisions the
  certificate for free.

The Wix site itself was never deleted, just disconnected from the
domain — going back would mean pointing the DNS at Wix's records
again. The github.io URL kept working the whole time, so the page
was never down while the domain moved. On 2026-12-01 the domain
moved to the main site — the `CNAME` left this repo for
`whenwhere-biz-main-site`, the DNS stayed exactly the same, and
`whenwhere.biz` started serving the main site instead.

The domain has moved to the main site — `whenwhere.biz` now serves
it, and this page lives at its project URL.

## Project structure

```text
whenwhere-biz-coming-soon/
├── .github/
│   └── workflows/
│       ├── pages.yml           # deploy on push to main (central reusable workflow)
│       └── screenshots.yml     # re-shoot screenshots/ after a deploy, commit back
├── apps-script/                # launch-list backend, pasted into Google by hand
│   ├── 00-config.gs            # settings (NOTIFY_EMAIL, SEND_CONFIRMATION)
│   ├── 01-endpoints.gs         # doGet + doPost
│   ├── 02-emails.gs            # notification + confirmation builders
│   ├── 03-sheet.gs             # Sheet helpers (tab, dedup, escaping)
│   └── README.md               # file map, paste steps, contract, review history
├── docs/
│   ├── LAUNCH-LIST-SETUP.md    # private Sheet + Apps Script setup, testing, troubleshooting
│   ├── LAUNCH-LIST-PIPELINE.md # how one signup travels: form → Sheet → emails → launch
│   ├── CUSTOM-DOMAIN.md        # point whenwhere.biz at this page (DNS + HTTPS)
│   └── workflows.md            # the two workflows: triggers, jobs, actions used
├── screenshots/
│   ├── desktop.png             # current desktop shot (1440×900, dark mode)
│   ├── mobile.png              # current mobile shot (390×844, dark mode)
│   ├── desktop-light.png      # current desktop shot (1440×900, light mode)
│   ├── mobile-light.png       # current mobile shot (390×844, light mode)
│   ├── manifest.json           # commit + date the set was taken at
│   ├── README.md               # the screenshots convention
│   └── archive/                # superseded shots, original names kept
├── tools/
│   └── shoot-screenshots.mjs   # re-shoot the pair (Node 20+, Chrome)
├── index.html                  # the page (markup + JSON-LD only)
├── style.css                   # all page styles, incl. the CSS starfield fallback
├── config.js                   # WHENWHERE_CONFIG (the launch-list endpoint)
├── app.js                      # signup form + sky canvas
├── favicon.png
├── README.md
└── LICENSE                     # © 2026 When&Where.biz, all rights reserved
```

## License

© 2026 When&Where.biz — All rights reserved. See `LICENSE`.
