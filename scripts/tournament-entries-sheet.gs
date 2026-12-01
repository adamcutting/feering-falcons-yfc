/**
 * Tournament entries -> private Google Sheet.
 *
 * The /tournament entry form sends every entry to Web3Forms (which emails the
 * 5-a-side mailbox) AND posts a copy here, which adds a row to the Sheet this
 * script is attached to. The Sheet stays private to its owner; only this
 * script's web address is public, and all it can do is add rows.
 *
 * Setup (done once, in the Google account that should own the entries):
 *   1. Create a Google Sheet, e.g. "5-a-side entries 2027".
 *   2. Extensions > Apps Script. Replace the code with this file. Save.
 *   3. Deploy > New deployment > type "Web app".
 *        Execute as: Me
 *        Who has access: Anyone
 *      Deploy, approve the permissions prompt, copy the Web app URL
 *      (ends in /exec).
 *   4. Put that URL in TOURNAMENT.entriesSheetUrl in src/lib/constants.ts.
 *
 * Changing this code later: Deploy > Manage deployments > edit (pencil) >
 * Version: New version. That keeps the same URL. "New deployment" makes a
 * new URL, which the site would not know about.
 *
 * Columns are created from whatever the form sends, so adding an age group
 * to the form just adds a column here; nothing in this script needs editing.
 */

// Fields stored as numbers so the Sheet can total them. Everything else is
// stored as plain text (keeps the leading 0 on phone numbers, and stops a
// value starting with "=" being run as a formula).
function isNumberField_(key) {
  return key.indexOf("Teams: ") === 0 || key === "Total teams" || key === "Total fee (£)";
}

function doPost(e) {
  var p = (e && e.parameter) || {};

  // Spam trap: the form has a hidden checkbox that people never tick.
  if (p.botcheck) return ok_();

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

    // The form sends one field, "entry": a JSON list of [column, value] pairs,
    // so columns come out in the same order as the form.
    var pairs;
    try {
      pairs = JSON.parse(p.entry || "[]");
    } catch (err) {
      return ok_();
    }
    if (!Array.isArray(pairs) || pairs.length === 0) return ok_();
    pairs = pairs.slice(0, 40); // the form sends ~17; caps junk posts

    var row = { Received: new Date() };
    var order = ["Received"];
    pairs.forEach(function (pair) {
      if (!Array.isArray(pair) || pair.length !== 2) return;
      var key = String(pair[0]).slice(0, 100);
      if (!key || key === "Received") return;
      if (!(key in row)) order.push(key);
      row[key] = String(pair[1]).slice(0, 500);
    });

    // Header row: keep existing columns in place, add any new ones on the end.
    var headers = sheet.getLastColumn() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String)
      : [];
    var added = false;
    order.forEach(function (key) {
      if (headers.indexOf(key) === -1) {
        headers.push(key);
        added = true;
      }
    });
    if (added) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    var values = [];
    var formats = [];
    headers.forEach(function (key) {
      var v = row[key];
      if (key === "Received") {
        values.push(v);
        formats.push("dd/mm/yyyy hh:mm");
      } else if (isNumberField_(key)) {
        var n = Number(v);
        values.push(v === undefined || v === "" || isNaN(n) ? 0 : n);
        formats.push("0");
      } else {
        values.push(v === undefined ? "" : String(v));
        formats.push("@");
      }
    });

    var r = sheet.getLastRow() + 1;
    var range = sheet.getRange(r, 1, 1, headers.length);
    range.setNumberFormats([formats]);
    range.setValues([values]);
  } finally {
    lock.releaseLock();
  }
  return ok_();
}

// Opening the URL in a browser shows this, which is a handy "is it live" check.
function doGet() {
  return ContentService.createTextOutput("Tournament entries sheet is connected.");
}

function ok_() {
  return ContentService.createTextOutput("ok");
}
