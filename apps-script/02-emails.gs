/**
 * When&Where.biz launch list — The two email builders — notification and confirmation, plain text + HTML. Pure functions: no Sheet or MailApp calls.
 *
 * One of four files in this Apps Script project. Apps Script has no
 * imports: every file shares one global scope, so the numbers only
 * set load order (config first — the rest read it) and editor sort.
 * Paste each file into the same project under its own name.
 * Setup, response contract and review history: README.md here.
 */

/**
 * Builds the per-signup notification email (plain text + HTML).
 *
 * Kept as a pure function — no SpreadsheetApp/MailApp calls — so
 * the wording and the escaping can be reasoned about (and tested)
 * without a live Sheet. The subject carries the running total in
 * parentheses so the inbox shows the list size at a glance, while
 * the fixed prefix keeps the thread filterable/searchable.
 *
 * Styling is deliberately light and inline-only: Gmail strips
 * `<style>` blocks, external stylesheets, webfonts and images, so
 * anything fancier would be stripped or blocked on arrival. No
 * logo, no webfont, no tracking pixel — a navy header bar, the
 * gold accent, and one link button. The plain-text body carries
 * the same content for clients that do not render HTML.
 *
 * @param {string} email The normalised (trimmed, lower-cased) address.
 * @param {number} total Running total on the list, header excluded.
 * @param {string} submittedText The signup time, already formatted.
 * @param {string} sheetUrl Link back to the launch-list Sheet, or
 *     '' when unknown — the link is then omitted, not rendered empty.
 * @return {{subject: string, body: string, htmlBody: string}} The
 *     three parts MailApp.sendEmail takes.
 */
function buildNotifyEmail(email, total, submittedText, sheetUrl) {
  // The address is escaped before it touches the HTML version: the
  // email regex allows characters like <, > and &, so an address
  // such as "<b>@example.com" would otherwise break out of the
  // markup in the notification. The plain-text body uses the raw
  // address — there is nothing to escape into there.
  var safeEmail = escapeHtml(email);
  var safeUrl = escapeHtml(sheetUrl);
  var subject = 'New When&Where launch-list signup (#' + total + ')';
  var body = 'New signup for the When&Where launch list:\n\n' +
    'Email: ' + email + '\n' +
    'Total on the list: ' + total + '\n' +
    'Submitted: ' + submittedText + '\n' +
    (sheetUrl ? 'Launch list: ' + sheetUrl + '\n' : '');
  var link = sheetUrl ?
    '<p style="margin:20px 0 0;"><a href="' + safeUrl + '" ' +
    'style="display:inline-block;background:#d9a441;color:#131a38;' +
    'padding:10px 18px;border-radius:999px;text-decoration:none;' +
    'font-family:Arial,sans-serif;font-size:14px;">' +
    'Open the launch list</a></p>' : '';
  var htmlBody =
    '<div style="font-family:Georgia,serif;color:#131a38;max-width:480px;">' +
    '<div style="background:#060a1a;color:#f2ead6;padding:16px 20px;' +
    'font-size:18px;letter-spacing:0.18em;">WHEN<span style="color:#d9a441;">WHERE</span></div>' +
    '<div style="background:#f6f1e6;padding:20px;">' +
    '<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:14px;">' +
    'New signup for the When&Where launch list</p>' +
    '<p style="margin:0 0 8px;font-size:18px;"><strong>' + safeEmail + '</strong></p>' +
    '<p style="margin:0 0 4px;font-family:Arial,sans-serif;font-size:14px;">' +
    'Total on the list: <strong>' + total + '</strong></p>' +
    '<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#454d6e;">' +
    'Submitted: ' + escapeHtml(submittedText) + '</p>' +
    link +
    '</div></div>';
  return { subject: subject, body: body, htmlBody: htmlBody };
}

/**
 * Builds the confirmation email to the new subscriber (plain text
 * + HTML). Pure, like buildNotifyEmail — no SpreadsheetApp/MailApp
 * calls — so the wording and the escaping can be tested without a
 * live Sheet.
 *
 * The copy states the honest total — this confirmation plus one
 * launch email, two emails in all — and offers removal by reply:
 * replies land in the owner's Gmail, and removing someone is
 * deleting their row from the Sheet. That is the unsubscribe
 * until the launch mail tool takes over. Same navy/gold inline
 * styling as the notification.
 *
 * @param {string} email The normalised (trimmed, lower-cased) address.
 * @return {{subject: string, body: string, htmlBody: string}} The
 *     three parts MailApp.sendEmail takes.
 */
function buildConfirmEmail(email) {
  var safeEmail = escapeHtml(email);
  var subject = "You're on the When&Where launch list";
  var body = "You're on the When&Where launch list.\n\n" +
    "We'll email you when we launch — one more email, and that's " +
    'everything.\n\n' +
    'This email was sent to ' + email + ' because someone signed ' +
    "up with that address. If that wasn't you, or you'd like to " +
    "be removed, just reply to this email — we'll take you off " +
    'the list.\n\n' +
    '— When&Where\n' +
    'whenwhere.biz';
  var htmlBody =
    '<div style="font-family:Georgia,serif;color:#131a38;max-width:480px;">' +
    '<div style="background:#060a1a;color:#f2ead6;padding:16px 20px;' +
    'font-size:18px;letter-spacing:0.18em;">WHEN<span style="color:#d9a441;">WHERE</span></div>' +
    '<div style="background:#f6f1e6;padding:20px;">' +
    '<p style="margin:0 0 8px;font-size:18px;"><strong>You&rsquo;re on the list</strong></p>' +
    '<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:14px;">' +
    'We&rsquo;ll email you when we launch &mdash; one more email, and that&rsquo;s everything.</p>' +
    '<p style="margin:0 0 20px;font-family:Arial,sans-serif;font-size:14px;color:#454d6e;">' +
    'This email was sent to <strong>' + safeEmail + '</strong> because someone ' +
    'signed up with that address. If that wasn&rsquo;t you, or you&rsquo;d like to be ' +
    'removed, just reply to this email &mdash; we&rsquo;ll take you off the list.</p>' +
    '<p style="margin:0;"><a href="https://whenwhere.biz" ' +
    'style="display:inline-block;background:#d9a441;color:#131a38;' +
    'padding:10px 18px;border-radius:999px;text-decoration:none;' +
    'font-family:Arial,sans-serif;font-size:14px;">' +
    'Visit When&Where.biz</a></p>' +
    '</div></div>';
  return { subject: subject, body: body, htmlBody: htmlBody };
}
