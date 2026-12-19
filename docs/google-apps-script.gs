/**
 * REDIRECTION forum: Google Sheet mirror of the registrations.
 *
 * The server posts rows here; each row is written (or rewritten) on the line of its
 * ticket reference, so the Sheet always shows the latest state, check-in time included.
 *
 * SET-UP (once, about 5 minutes)
 *  1. Open the Google Sheet that should hold the registrations.
 *  2. Extensions -> Apps Script. Delete the sample code, paste this whole file, save.
 *  3. Project Settings (gear icon) -> Script Properties -> Add property:
 *        SECRET = a long random string (same value goes in the server's .env as SHEET_WEBHOOK_SECRET)
 *  4. Deploy -> New deployment -> type "Web app":
 *        Execute as: Me        Who has access: Anyone
 *     Authorise when asked. Copy the Web app URL (ends with /exec).
 *  5. On the server, in .env:  SHEET_WEBHOOK_URL=<that URL>   SHEET_WEBHOOK_SECRET=<the secret>
 *     Restart the service. The panel's Log tab shows "Google Sheet: synced …" once it works.
 *
 *  After editing this script you must make a NEW deployment (Deploy -> Manage deployments ->
 *  edit -> new version), otherwise the old code keeps running.
 */

var SHEET_NAME = "Registrations";
var COLUMNS = [
  "reference", "fullName", "email", "phone", "status", "organisation", "level", "role",
  "interests", "sessions", "lunch", "source", "notes", "registeredAt", "checkedInAt", "updatedAt",
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    var secret = PropertiesService.getScriptProperties().getProperty("SECRET");
    if (!secret || body.secret !== secret) return reply({ ok: false, error: "bad secret" });
    var rows = body.rows || [];
    var sheet = getSheet();
    var upserted = upsertRows(sheet, rows);
    return reply({ ok: true, upserted: upserted });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Lets you check the deployment in a browser: shows how many rows the sheet holds.
function doGet() {
  var sheet = getSheet();
  return reply({ ok: true, rows: Math.max(0, sheet.getLastRow() - 1), sheet: sheet.getParent().getUrl() });
}

// The spreadsheet to write to. A script opened from the sheet (Extensions -> Apps Script)
// uses that sheet. A script created on its own (script.google.com) uses the sheet whose ID
// is in the SHEET_ID script property, or creates "REDIRECTION - Inscriptions" in the
// owner's Drive the first time and remembers it.
function getSpreadsheet() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  var created = SpreadsheetApp.create("REDIRECTION - Inscriptions");
  props.setProperty("SHEET_ID", created.getId());
  return created;
}

function getSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function upsertRows(sheet, rows) {
  var last = sheet.getLastRow();
  var index = {};
  if (last > 1) {
    var refs = sheet.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < refs.length; i++) index[String(refs[i][0])] = i + 2;
  }
  var toAppend = [];
  for (var j = 0; j < rows.length; j++) {
    var row = rows[j];
    var values = COLUMNS.map(function (c) { return row[c] == null ? "" : row[c]; });
    var at = index[String(row.reference)];
    if (at) sheet.getRange(at, 1, 1, COLUMNS.length).setValues([values]);
    else toAppend.push(values);
  }
  if (toAppend.length) sheet.getRange(last + 1, 1, toAppend.length, COLUMNS.length).setValues(toAppend);
  return rows.length;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
