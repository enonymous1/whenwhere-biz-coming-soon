/**
 * When&Where.biz launch list — The web-app endpoints: doGet (health check) and doPost (one signup).
 *
 * One of four files in this Apps Script project. Apps Script has no
 * imports: every file shares one global scope, so the numbers only
 * set load order (config first — the rest read it) and editor sort.
 * Paste each file into the same project under its own name.
 * Setup, response contract and review history: README.md here.
 */

/**
 * Health-check endpoint. Open the Web app URL in a browser: this
 * text means the deployment is live and reachable.
 *
 * @return {GoogleAppsScript.Content.TextOutput} Plain-text status line.
 */
function doGet() {
  return ContentService.createTextOutput(
    'When&Where launch list — POST an email to join.');
}

/**
 * Records one launch-list signup.
 *
 * Accepts a form-encoded POST with a single `email` field, dedups
 * it case-insensitively against column B, and appends
 * `[timestamp, email]` when it is new. A repeat address returns
 * `ok` with no second row, so a client retry after a timeout can
 * never create a duplicate.
 *
 * The whole read-check-write runs under a script lock: without it,
 * two concurrent duplicate POSTs can both pass the dedup scan
 * before either appends, and the list gets two rows for one address.
 *
 * @param {GoogleAppsScript.Events.DoPost} e The POST event; only
 *     `e.parameter.email` (form-encoded) is read.
 * @return {GoogleAppsScript.Content.TextOutput} Plain text `ok` on
 *     success (including deduped repeats), or a generic
 *     `error: …` message on failure. Always HTTP 200 — the page
 *     reads the body, not the status.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    // Serialise the dedup check + append (see the JSDoc above).
    // If the lock is busy, tell the caller to retry rather than
    // risking a duplicate row — the page's retry is dedup-safe.
    locked = lock.tryLock(LOCK_TIMEOUT_MS);
    if (!locked) {
      return ContentService.createTextOutput('error: busy, please retry');
    }

    var email = String((e && e.parameter && e.parameter.email) || '').trim().toLowerCase();
    if (email.length === 0 || email.length > MAX_EMAIL_LENGTH ||
        FORMULA_LEAD_RE.test(email) || !EMAIL_RE.test(email)) {
      return ContentService.createTextOutput('error: invalid email');
    }

    var sheet = ensureSheet();
    if (isDuplicate(sheet, email)) {
      return ContentService.createTextOutput('ok');
    }

    // new Date() uses the script's timezone (Project Settings →
    // Time zone, defaulting to the Sheet's). The Sheet displays it
    // in that zone; if the list is ever exported for another
    // timezone, convert at export time, not here.
    var submitted = new Date();
    sheet.appendRow([submitted, email]);

    // The running total, exact at this moment: the dedup check and
    // the append above ran under the script lock, so no other
    // signup can have slipped in between. Minus one for the
    // header row.
    var total = sheet.getLastRow() - 1;
    var submittedText = Utilities.formatDate(
      submitted, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // The confirmation goes first, then the owner notification
    // below: the page promises the visitor an email ("We'll email
    // you the moment we launch"), so when the day's mail quota is
    // nearly out, the visitor's email gets the remaining sends
    // first — the owner always has the Sheet as the record.
    // Best-effort, like the notification: a failure is logged,
    // never returned (the row above is already saved). Deduped
    // repeats never reach this code (they returned 'ok' above),
    // so nobody gets a second confirmation.
    if (SEND_CONFIRMATION) {
      try {
        var confirm = buildConfirmEmail(email);
        MailApp.sendEmail({
          to: email,
          subject: confirm.subject,
          body: confirm.body,
          htmlBody: confirm.htmlBody,
          name: 'When&Where.biz'
        });
      } catch (confirmErr) {
        Logger.log('Launch-list confirmation email failed for %s: %s', email, confirmErr);
      }
    }

    // Notification is best-effort and must never fail the signup:
    // the row above is already saved, so a mail failure (bad
    // NOTIFY_EMAIL, daily quota) is logged, not returned as an
    // error — otherwise the page would report failure for a
    // signup that landed, and the visitor's retry would look
    // like a second failure.
    if (NOTIFY_EMAIL && EMAIL_RE.test(NOTIFY_EMAIL)) {
      try {
        var notify = buildNotifyEmail(
          email, total, submittedText, getSpreadsheetUrl());
        MailApp.sendEmail({
          to: NOTIFY_EMAIL,
          subject: notify.subject,
          body: notify.body,
          htmlBody: notify.htmlBody,
          name: 'When&Where.biz'
        });
      } catch (mailErr) {
        Logger.log('Launch-list notify email failed for %s: %s', email, mailErr);
      }
    } else if (NOTIFY_EMAIL) {
      Logger.log('Launch-list NOTIFY_EMAIL is not a valid email address; skipping notification.');
    }
    return ContentService.createTextOutput('ok');
  } catch (err) {
    // Log the detail where the owner can see it (Executions log)
    // and give the caller a generic message. The old code returned
    // 'error: ' + err, handing an anonymous caller the raw
    // exception — sheet names, quota errors, stack fragments.
    Logger.log('Launch-list doPost failed: %s', err);
    return ContentService.createTextOutput('error: unavailable, please try again');
  } finally {
    if (locked) lock.releaseLock();
  }
}
