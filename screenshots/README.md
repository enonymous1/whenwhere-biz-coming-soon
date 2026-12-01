# Screenshots

The current set — the live page as it looks right now — lives at the
top of this directory, dark and light side by side at the same
viewports, so the two themes compare directly:

- `desktop.png` — 1440×900 viewport, dark mode
- `mobile.png` — 390×844 viewport, dark mode, deviceScaleFactor 2
- `desktop-light.png` — 1440×900 viewport, light mode
- `mobile-light.png` — 390×844 viewport, light mode, deviceScaleFactor 2
- `manifest.json` — the commit the set was taken at, the date, and the
  viewport + theme each shot used

The page follows the OS; the dark pair is the one the README shows
and the one the portfolio (jpl-dev) will pull for the project card —
one known set, same sizes everywhere. The light pair is the same
page in warm ivory, kept for comparison.

## Re-shooting

```bash
node tools/shoot-screenshots.mjs
```

That serves the repo locally and shoots the working copy, so the
pictures show exactly what is committed. It needs Node 20+ and a
Chrome/Chromium binary (it looks in the usual places, or set
`CHROME_PATH`). To shoot the live site instead — after a push, to
confirm what is actually deployed — pass `--url`:

```bash
node tools/shoot-screenshots.mjs --url https://enonymous1.github.io/whenwhere-biz-coming-soon/
```

On the dev box, Chrome needs the egress proxy for the Google Fonts to
load: add `--proxy http://127.0.0.1:3129` (the local forwarder) or set
`SCREENSHOT_PROXY`.

## When a set goes stale

A set is stale when a commit touching `index.html`, `style.css`,
`app.js`, or `config.js` is newer than the commit in `manifest.json`
— compare against the page files, not raw HEAD, because the commit
that lands the shots is itself newer than the manifest by one. When
the page changes, re-shoot, then move the superseded set into
`archive/` under their original names before committing the new one.
Never delete a superseded shot outright: the archive is the visual
history of the page.

## Automation

`.github/workflows/screenshots.yml` keeps this directory current
without a hand: after every successful deploy it runs three jobs —
`check` (is the set stale, by the rule above), `shoot` (the central
screenshot workflow in `enonymous1/gh-actions`, narrowed to this
set: 1440×900 + 390×844, light + dark), and `commit` (copies the
four PNGs in, writes a fresh `manifest.json` with `source: "live"`
and the deployed commit, pushes, then dispatches the deploy
workflow so the new shots go live — a push made with GitHub's own
token does not trigger other workflows, so the dispatch is what
publishes them). The same workflow runs by hand from the Actions
tab. The local script below stays the manual path for re-shooting
from a working copy.

## Deployment

`screenshots/` deploys with the site (the Pages workflow uploads the
whole repo), so the current pair is also directly linkable, e.g.
`https://enonymous1.github.io/whenwhere-biz-coming-soon/screenshots/desktop.png`.
