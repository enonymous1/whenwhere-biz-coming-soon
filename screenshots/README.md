# Screenshots

The current pair — the live page as it looks right now — lives at the
top of this directory:

- `desktop.png` — 1440×900 viewport, dark mode
- `mobile.png` — 390×844 viewport, dark mode, deviceScaleFactor 2
- `manifest.json` — the commit the pair was taken at, the date, and the
  viewport each shot used

The page follows the OS, so these are dark-mode shots; the light
rendering is the same layout in warm ivory. The pair is what the
portfolio (jpl-dev) will pull for the project card — one known pair,
same sizes everywhere.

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
node tools/shoot-screenshots.mjs --url https://whenwhere.biz
```

On the dev box, Chrome needs the egress proxy for the Google Fonts to
load: add `--proxy http://127.0.0.1:3129` (the local forwarder) or set
`SCREENSHOT_PROXY`.

## When a pair goes stale

A pair is stale when a commit touching `index.html`, `style.css`,
`app.js`, or `config.js` is newer than the commit in `manifest.json`
— compare against the page files, not raw HEAD, because the commit
that lands the shots is itself newer than the manifest by one. When
the page changes, re-shoot, then move the superseded pair into
`archive/` under their original names before committing the new one.
Never delete a superseded shot outright: the archive is the visual
history of the page.

## Deployment

`screenshots/` deploys with the site (the Pages workflow uploads the
whole repo), so the current pair is also directly linkable, e.g.
`https://whenwhere.biz/screenshots/desktop.png`.
