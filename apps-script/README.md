# Launch-list Apps Script backend

The signup form's server side: a Google Apps Script web app bound to a
private Sheet. It records one row per signup (`Submitted | Email`,
deduped by address), optionally emails the owner per signup, and sends
each new subscriber a confirmation. Full setup walkthrough:
[../docs/LAUNCH-LIST-SETUP.md](../docs/LAUNCH-LIST-SETUP.md); how one
signup travels: [../docs/LAUNCH-LIST-PIPELINE.md](../docs/LAUNCH-LIST-PIPELINE.md).

## Files

Split 2026-12-07 from the single 502-line `Code.gs`, so each file is
small enough to read at a glance and the settings live alone:

| File | What |
| --- | --- |
| `00-config.gs` | Settings — `NOTIFY_EMAIL`, `SEND_CONFIRMATION`, tab name, headers, limits. The only file with values to change |
| `01-endpoints.gs` | `doGet` (health check) and `doPost` (one signup: validate → dedup → append → emails) |
| `02-emails.gs` | Notification + confirmation email builders (plain text + HTML). Pure functions |
| `03-sheet.gs` | Sheet helpers: tab creation/repair, dedup scan, HTML escaping, Sheet link |

Apps Script has no imports — every file in a project shares one global
scope, so functions are visible across files regardless of order. The
numbers set load order (config first, since the rest read it) and keep
the editor list sorted the way the code reads.

## Pasting into Google

1. In the private launch-list Sheet: **Extensions → Apps Script**.
2. Create four script files (**+ → Script**) named `00-config`,
   `01-endpoints`, `02-emails`, `03-sheet` (the editor adds `.gs`
   itself) and paste each repo file into its namesake. Delete the
   default `Code.gs` contents — or the file — so nothing is defined
   twice.
3. Set `NOTIFY_EMAIL` in `00-config` if you want a per-signup email.
   After this first paste, updating the other three files never
   touches that setting.
4. **Deploy → Manage deployments → edit → new version** (or a new
   deployment the first time: Execute as: Me, Who has access: Anyone).
   The web app URL stays the same across versions.

## Behaviour, contract, review history

The script creates a 'Launch list' tab on first submit if it does
not exist yet, and writes the header row (below) when the tab is
empty. It appends one row per signup, in this order:
  Submitted | Email
A repeat signup from the same address is deduped — the page is
told 'ok' but no second row is written. If the tab already has
rows with no headers, the script now inserts the header row at
the top instead of silently treating the first data row as a
header (the old behaviour — see {@link ensureSheet}).

Keep this Sheet private (never publish it to the web). The page
only needs the Web app URL; nobody needs the Sheet link.

Per-signup notification (2026-11-25): when NOTIFY_EMAIL is set,
each new signup sends one email with the address, the running
total on the list, the submitted time, and a link back to this
Sheet. The email is sent both as plain text and as a lightly
styled HTML version (inline styles only — Gmail strips
`<style>` blocks and external fonts/images, so there is no
stylesheet, logo, or tracking pixel to strip). The address is
HTML-escaped before it goes into the HTML version.

Subscriber confirmation (2026-11-25): when SEND_CONFIRMATION
is on, each NEW signup also gets a short confirmation email —
the page already promises "We'll email you the moment we
launch", so this is that promise arriving. Same navy/gold
inline styling as the notification, but no running total and
no Sheet link (those are owner-only). It names the address it
was sent to and routes both cases to one reply: if the signup
wasn't theirs, or they'd like to be removed, just reply and
the row is deleted. (An earlier draft told a mistaken
recipient to ignore it — but an ignored address would still
get the launch email, so ignoring was the one thing that
didn't work.) A deduped repeat sends nothing. Both emails go
out via MailApp, which means they come from the Gmail account
the script runs as — the owner's personal Gmail, for now —
but both carry the display name `When&Where.biz` (the `name`
option on each send), so that is what the recipient's inbox
shows, exactly like the main site's emails. Sending from
hello@whenwhere.biz needs a verified Gmail alias for that
address plus a switch to GmailApp.sendEmail({from: ...});
that is a later change, not a code tweak (see
LAUNCH-LIST-SETUP.md).

Quota note: Apps Script counts recipients, not emails — a
consumer Gmail account gets 100 recipients a day, so with
both emails on, one signup costs two recipients and the day's
budget covers 50 signups. Both sends are best-effort and
logged; the signup itself never depends on either.

Response contract (the page depends on this — do not change it
without changing index.html in step):
  - Success (including a deduped repeat): plain text `ok`.
  - Anything else: plain text starting `error: `.
  Apps Script always answers HTTP 200, even on rejection, so the
  page reads the body, not the status. Error bodies are generic
  on purpose: the detail goes to the Executions log (Logger.log),
  not to an anonymous caller.

Review history — reviewed 2026-11-25 against the shipped tip
(commit beee9e0). Fixes applied in this copy, see REVIEW.md:
[R11] Dedup + append now run under a script lock (LockService).
      The old check-then-append had a race: two concurrent
      duplicate POSTs could both pass the dedup scan and both
      append. The lock makes the whole read-check-write atomic.
[R12] A MailApp failure no longer reports the signup as failed.
      The row was already appended; the old code threw after the
      append, so the page said "something went wrong" for a
      signup that had landed. Mail is now best-effort, logged.
[R13] Error bodies no longer leak internals (`'error: ' + err`
      used to hand the caller the raw exception, including sheet
      and quota details). Callers get a generic message.
[R14] Header handling: a tab with data but no header row gets
      headers inserted at row 1 (was: row 1 silently treated as
      the header, so that address was never deduped).
[R15] Guards added: bound-sheet missing (standalone copy),
      254-char email cap, formula-injection leading characters
      (`=`, `+`, `-`, `@`) rejected, NOTIFY_EMAIL validated
      before use instead of failing every signup.

Known limits, deliberately left as-is (see REVIEW.md §3):
- Dedup is an O(n) scan of column B on every signup. Fine for a
  launch list (hundreds of rows); at thousands of rows it gets
  slow, and the fix then is a second lookup tab or CacheService,
  not a bigger scan.
- No rate limiting or CAPTCHA: "Who has access: Anyone" means
  anyone with the URL can POST. Google's quotas are the only
  throttle. If spam ever lands, the fix is a token/honeypot in
  the form, not a secret URL.
- Only form-encoded POSTs are accepted (e.parameter). The page
  sends URLSearchParams for exactly this reason; a JSON body
  would arrive with an empty e.parameter and be rejected.
