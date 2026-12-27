/**
 * Miren cafe menu — Apps Script backend (read-only menu feed).
 *
 * RECONSTRUCTED SOURCE, not the recovered original: this file was written
 * on 13 Dec 2026 from the client contract in
 * documentation/apps-script-contract.md (the live deployment's source was
 * not in this repository). It reproduces the behaviour the client relies
 * on; before redeploying from it, the maintainer must verify the sheet
 * name/layout and the deployment settings against the live project, and
 * must not replace the live deployment blindly.
 *
 * Sheet contract (first row = headers, exact names):
 *   id | name | name_en | category | category_en | price | image_url | available
 * Only these columns are returned (whitelist); any other column in the
 * sheet is never exposed. Rows with no name are skipped.
 *
 * Configuration (no secrets in this file):
 *   - Bound script (created from the sheet): nothing to set; the active
 *     spreadsheet is used.
 *   - Standalone script: set the SPREADSHEET_ID script property
 *     (Project Settings -> Script Properties) to the sheet's id. The id
 *     is an identifier, not a credential, but it is kept out of the repo
 *     so the sheet is not linked from public code.
 *   - SHEET_NAME below: set it to the menu tab's name. Empty means the
 *     first tab — verify that really is the menu tab before deploying,
 *     so no other tab is ever served.
 *
 * Deploy as a Web App (execute as owner, access: anyone), copy the /exec
 * URL into API_URL in docs/app.js, and redeploy a NEW version after every
 * edit here or the live endpoint keeps serving the old code.
 */
var SHEET_NAME = '';
var CACHE_SECONDS = 15;
var FIELDS = ['id', 'name', 'name_en', 'category', 'category_en', 'price', 'image_url', 'available'];

function doGet(e) {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('menu_json');
    if (cached) return jsonResponse_(cached);

    var sheet = menuSheet_();
    if (!sheet) return jsonResponse_(JSON.stringify({ error: 'unavailable' }));

    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return jsonResponse_(JSON.stringify([]));

    var headers = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
    var items = values.slice(1)
      .filter(function (row) {
        return row.some(function (c) { return String(c).trim() !== ''; });
      })
      .map(function (row) {
        var raw = {};
        headers.forEach(function (header, i) {
          if (FIELDS.indexOf(header) !== -1) raw[header] = row[i];
        });
        return normalizeItem_(raw);
      })
      .filter(function (item) { return item.name !== ''; });

    var body = JSON.stringify(items);
    try { cache.put('menu_json', body, CACHE_SECONDS); } catch (err) {}
    return jsonResponse_(body);
  } catch (err) {
    // Generic error only: never leak internal messages to visitors. The
    // client treats a non-array response as a retryable load error.
    return jsonResponse_(JSON.stringify({ error: 'unavailable' }));
  }
}

// Read-only by design: no doPost, so the endpoint cannot write to the sheet.

function menuSheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  var spreadsheet = id
    ? SpreadsheetApp.openById(id)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) return null;
  return SHEET_NAME
    ? spreadsheet.getSheetByName(SHEET_NAME)
    : spreadsheet.getSheets()[0];
}

function normalizeItem_(raw) {
  function text(name) {
    var value = raw[name];
    return value === undefined || value === null ? '' : String(value).trim();
  }
  var image = text('image_url');
  if (image && image.indexOf('https://') !== 0) image = ''; // https images only
  var price = Number(raw.price);
  return {
    // Keep numeric ids (including 0) as numbers; text ids stay text.
    // An empty id stays '' so the client falls back to the row index.
    id: typeof raw.id === 'number' ? raw.id : text('id'),
    name: text('name'),
    name_en: text('name_en'),
    category: text('category'),
    category_en: text('category_en'),
    // Invalid/negative prices become 0, matching the client's own rule.
    price: isFinite(price) && price >= 0 ? price : 0,
    image_url: image,
    available: isAvailable_(raw.available)
  };
}

// Missing column/cell = available (backward compatible). Explicit
// false/no/0/لا/خلص (text, number or boolean) = sold out.
function isAvailable_(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  var v = String(value).trim().toLowerCase();
  return ['false', 'no', '0', 'لا', 'خلص'].indexOf(v) === -1;
}

function jsonResponse_(body) {
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
