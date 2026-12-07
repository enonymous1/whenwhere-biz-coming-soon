/**
 * When&Where.biz launch list — Settings — the only file with values to change (NOTIFY_EMAIL, SEND_CONFIRMATION). Everything else reads these.
 *
 * One of four files in this Apps Script project. Apps Script has no
 * imports: every file shares one global scope, so the numbers only
 * set load order (config first — the rest read it) and editor sort.
 * Paste each file into the same project under its own name.
 * Setup, response contract and review history: README.md here.
 */

/** Blank = no per-signup email; put your Gmail here to get one per signup. */
var NOTIFY_EMAIL = '';
/**
 * On = each new signup also gets a short confirmation email (see
 * buildConfirmEmail). Sent from the Gmail account this script
 * runs as, via MailApp — until a hello@whenwhere.biz alias exists
 * and the sends move to GmailApp, there is no prettier From.
 */
var SEND_CONFIRMATION = true;
/** Tab holding the launch list. Created on first submit if missing. */
var SHEET_TAB = 'Launch list';
/** Header row, written to an empty tab (or inserted above headerless data). */
var HEADERS = ['Submitted', 'Email'];

/**
 * Maximum email length (RFC 5321/5322 path limit). Matches the
 * `maxlength="254"` on the form field in index.html — keep the two
 * in sync, so the page never promises an address the server rejects.
 * @type {number}
 */
var MAX_EMAIL_LENGTH = 254;

/**
 * Email check, byte-identical to the one in index.html. It knowingly
 * rejects a few valid addresses (1-character TLDs, quoted local
 * parts, non-ASCII). Loosen one side without the other and the page
 * will promise signups the server then rejects.
 * @type {RegExp}
 */
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Leading characters that would let a Sheet treat the value as a
 * formula when the CSV is opened elsewhere (formula/CSV injection).
 * A legitimate address essentially never starts with one of these,
 * so rejecting them costs nothing and closes the hole.
 * @type {RegExp}
 */
var FORMULA_LEAD_RE = /^[=+\-@]/;

/** How long doPost waits for the script lock before telling the caller to retry. */
var LOCK_TIMEOUT_MS = 10000;
