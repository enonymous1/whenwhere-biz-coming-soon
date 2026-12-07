/**
 * When&Where.biz launch list — Sheet helpers: tab creation/repair, dedup scan, HTML escaping, Sheet link.
 *
 * One of four files in this Apps Script project. Apps Script has no
 * imports: every file shares one global scope, so the numbers only
 * set load order (config first — the rest read it) and editor sort.
 * Paste each file into the same project under its own name.
 * Setup, response contract and review history: README.md here.
 */

/**
 * Escapes a value for interpolation into HTML text or an attribute.
 * Ampersand first — escaping it last would double-escape the
 * entities the other replacements just wrote.
 *
 * @param {string} value The raw value.
 * @return {string} The value with &, <, >, " and ' escaped.
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Link back to the launch-list Sheet for the notification email.
 * The link goes only to NOTIFY_EMAIL (the owner), never to a
 * visitor, and it grants nothing — the recipient already owns the
 * Sheet. Returns '' when the spreadsheet cannot be resolved, so
 * the caller omits the link instead of sending a broken one.
 *
 * @return {string} The Sheet URL, or ''.
 */
function getSpreadsheetUrl() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss ? ss.getUrl() : '';
}

/**
 * Returns the launch-list tab, creating it (with headers) if needed.
 *
 * Handles three states, because the tab's history is not guaranteed:
 * missing → create + headers; empty → headers; has rows but row 1
 * is not the header row → insert headers at the top. The last case
 * is the fix for the old behaviour, which silently treated the
 * first data row as the header — that address was then never
 * deduped, and every later signup compared against the wrong rows.
 *
 * @return {GoogleAppsScript.Spreadsheet.Sheet} The launch-list tab.
 * @throws {Error} If this script is not bound to a spreadsheet
 *     (e.g. pasted into a standalone script), so the caller gets a
 *     clean error instead of a null-dereference downstream.
 */
function ensureSheet() {
  // getActiveSpreadsheet() is null in a standalone script. This
  // script is only ever meant to be bound to the launch-list Sheet,
  // so fail loudly here rather than crashing on getSheetByName.
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Launch-list script is not bound to a spreadsheet');
  }
  var sheet = ss.getSheetByName(SHEET_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_TAB);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    return sheet;
  }
  var firstRow = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var hasHeaders = true;
  for (var i = 0; i < HEADERS.length; i++) {
    if (String(firstRow[i]).trim() !== HEADERS[i]) {
      hasHeaders = false;
      break;
    }
  }
  if (!hasHeaders) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  return sheet;
}

/**
 * Case-insensitive dedup check against column B (Email).
 *
 * This is an O(n) scan of the whole column on every signup: one
 * getValues() call, then a linear loop that exits on the first
 * match. That is fine for a launch list (hundreds of rows) and is
 * the simplest correct shape while the list is small. Do not "fix"
 * it with a per-row getValue() loop — that would be n API calls
 * instead of one. When the list reaches thousands of rows, replace
 * this with a lookup tab or CacheService, not a bigger scan.
 *
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet The launch-list tab.
 * @param {string} email The normalised (trimmed, lower-cased) address.
 * @return {boolean} True if the address is already on the list.
 */
function isDuplicate(sheet, email) {
  var last = sheet.getLastRow();
  if (last <= 1) return false; // headers only (or empty) — nothing to match
  var existing = sheet.getRange(2, 2, last - 1, 1).getValues();
  for (var i = 0; i < existing.length; i++) {
    if (String(existing[i][0]).trim().toLowerCase() === email) {
      return true;
    }
  }
  return false;
}
