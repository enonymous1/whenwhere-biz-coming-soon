# Workflows

Two workflows, both thin callers: the real logic lives in the central
reusable workflows in [enonymous1/gh-actions](https://github.com/enonymous1/gh-actions),
and this repo only declares what to build and when to shoot. That split
is deliberate — the same deploy and screenshot machinery serves the
main site and the drone site, so a fix lands once, centrally.

Both callers pin `@main`, not `@v1`: the `v1` tag in gh-actions still
points at v0.2.5 while `main` has moved well past it. Moving these
callers to `@v1` waits on a release tag there and the `v1` tag being
moved to it. (The version notes in the caller comments date from
2026-11-29 and are stale — this file is the current record.)

## At a glance

| Workflow | File | Trigger | What it does |
| --- | --- | --- | --- |
| Deploy to GitHub Pages | `.github/workflows/pages.yml` | Push to `main`, manual | Builds and deploys the page to GitHub Pages via the central reusable workflow |
| Screenshots | `.github/workflows/screenshots.yml` | After a successful deploy, manual (with `force`) | Re-shoots `screenshots/` when the page changed, commits the fresh set, redeploys |

## Deploy to GitHub Pages (`pages.yml`)

One job, `pages`, calling
`enonymous1/gh-actions/.github/workflows/pages-deploy.yml@main` with
`runtime: static`, `artifact_path: .` (the repo root is the site — no
install, no build step) and `deploy: true`.

- **Why a reusable workflow:** the split build/deploy shape is a
  standing rule — a single job that uploads the Pages artifact and
  deploys it in the same job intermittently fails with "Found 0
  artifact(s)" because the deploy step can't see an artifact uploaded
  moments earlier in the same job. That shape lives in gh-actions now;
  the previous hand-written split workflow is in this repo's git
  history if the central one ever misbehaves.
- **Permissions:** the calling job grants `contents: read`,
  `pages: write` and `id-token: write`. A reusable workflow's jobs can
  only use what the caller grants, and the nested deploy job needs the
  Pages pair — GitHub rejects the workflow at parse time without them,
  even with `deploy: false`.
- **Proven wiring:** the first run used `deploy: false` (build and
  upload green, deploy skipped, live site untouched) before `deploy`
  was flipped to `true`.

## Screenshots (`screenshots.yml`)

Keeps `screenshots/` current automatically: after every successful
deploy, shoot the live page and commit the fresh set back. Three jobs
in one chain:

1. **check** — is the set stale? Compares the newest commit touching
   the page files (`index.html`, `style.css`, `app.js`, `config.js`)
   against the commit recorded in `screenshots/manifest.json` (an
   ancestor check, so a bot commit on top doesn't count as a page
   change). Not stale, the run stops here. The gate is git history,
   never image bytes — the starfield is random on every capture, so
   the PNGs differ even when the page didn't. Manual dispatch with
   `force=true` re-shoots anyway; that's the only way back from a bad
   set (a manifest that calls an error page current), since the gate
   would otherwise skip every re-shoot.
2. **shoot** — the central reusable screenshot workflow
   (`enonymous1/gh-actions/.github/workflows/screenshot.yml@main`),
   narrowed to this repo's set: desktop 1440×900 and mobile 390×844,
   light **and** dark, so the light shots sit next to the dark ones
   for easy comparison. Shoots the live project URL
   (`https://enonymous1.github.io/whenwhere-biz-coming-soon/`) — since
   the domain moved to the main site, shooting `whenwhere.biz` here
   would commit main-site screenshots into this repo.
3. **commit** — downloads the artifact, copies the four PNGs into
   `screenshots/`, writes a fresh `manifest.json`, and commits +
   pushes as `github-actions[bot]` — then dispatches `pages.yml` so
   the new shots go live. The dispatch is load-bearing: a push made
   with GitHub's own token does not trigger other workflows, so
   without it the committed shots would sit undeployed until the next
   real push. This job holds the write permissions
   (`contents: write`, `actions: write`); the workflow default is
   `contents: read`.

The trigger guard matters too: on `workflow_run` the check job only
runs when the deploy **succeeded**, so a failed deploy never gets
screenshotted as if it were the new page.

## Actions used

| Action | Vendor | Where | Typical usage |
| --- | --- | --- | --- |
| [`actions/checkout`](https://github.com/actions/checkout) `v7` | GitHub (`actions` org) | `screenshots.yml` check + commit jobs | Checks out the repo. The check job uses `fetch-depth: 0` — full history, because the staleness gate walks git log |
| [`actions/download-artifact`](https://github.com/actions/download-artifact) `v7` | GitHub (`actions` org) | `screenshots.yml` commit job | Downloads the `coming-soon-screenshots` artifact the shoot job uploaded, so the PNGs can be copied into `screenshots/` and committed |
| [`enonymous1/gh-actions` `pages-deploy.yml`](https://github.com/enonymous1/gh-actions) `@main` | Own central repo | `pages.yml` | Reusable split build/deploy GitHub Pages workflow (validate → build → deploy as separate jobs) |
| [`enonymous1/gh-actions` `screenshot.yml`](https://github.com/enonymous1/gh-actions) `@main` | Own central repo | `screenshots.yml` shoot job | Reusable Playwright screenshot workflow: fresh browser context per viewport × theme, uploads the shots as an artifact |

## Deliberately not automated / known gaps

- **No Dependabot on this repo.** Action pins only move by hand. The
  C# repos run grouped-monthly Dependabot for `github-actions`; this
  repo doesn't have it yet.
- **`download-artifact` is `v7`** while the C# repos run `v8` (paired
  with `upload-artifact` `v7` there). Here the upload happens inside
  the gh-actions screenshot workflow, so before bumping the download
  side, check the upload version it pairs with — the two majors have
  to stay compatible.
- **Callers pin `@main`.** Every gh-actions merge changes what these
  workflows run, with no version gate. That's been fine so far (the
  central repo is his too), but `@v1` is the intended pin once the tag
  is moved to a current release.
- **No CI gate on the page itself.** There is no test suite to run —
  the page is static HTML/CSS/JS, and the deploy is the check. The
  Apps Script backend (`apps-script/`, four `.gs` files) is pasted
  into Google by hand; no workflow touches it.
