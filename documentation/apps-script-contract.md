# Sheet / Apps Script contract

The menu page (`docs/index.html`) is a static client. All menu data comes
from one Google Apps Script web-app endpoint (`API_URL` in the page), which
reads a Google Sheet. This document is written from the client code; sheet
ownership and the server-side source are **unconfirmed here** and must be
recorded by the maintainer before anyone relies on rebuilding the backend.

## Endpoint behaviour (as used by the client)
- `GET API_URL` → JSON array of item objects. Read-only (`doGet`); the page
  never writes to the sheet.
- The endpoint URL is a public deployment identifier, not a secret, but it
  is a full operational dependency: if the deployment is deleted or its
  access changes, the menu stops loading.
- Client timeout: 15 s (`AbortController`); failures show a retryable error.
- Client cache: `sessionStorage`, schema version 2, 5-minute TTL.

## Item fields
| Field | Type | Notes |
|---|---|---|
| `id` | string/number | Optional; `0` is a valid id. Missing ids fall back to the row index. Duplicate ids: the first row wins, later duplicates are skipped. |
| `name` | string | Arabic item name (required in practice). |
| `name_en` | string | Optional English name; missing → Arabic shown in EN UI. |
| `category` | string | Arabic category; drives the filter buttons. |
| `category_en` | string | Optional English category label; missing → Arabic label. |
| `price` | number | Non-negative; invalid/negative values are normalised to `0`. Displayed with 2 decimals. |
| `image_url` | string | Optional; only `https:` URLs are rendered, with `referrerpolicy="no-referrer"`. |

All fields are treated as untrusted: names/categories are HTML-escaped,
image URLs are scheme-checked, and ids are `CSS.escape`d in selectors.

## Ordering
Checkout builds a WhatsApp message (table number 1–4 digits, items,
optional notes up to 200 chars, total) and opens WhatsApp to the single
public ordering number configured in the page. There is no payment and no
order confirmation in the site; the cafe confirms the total before
preparation. The cart is cleared only after the user confirms sending.

## Redeploying / changing the endpoint
1. In Apps Script, deploy the script as a web app (execute as owner,
   access: anyone) and copy the `/exec` URL.
2. Update `API_URL` in `docs/index.html` in a PR; run `node scripts/check.mjs`.
3. Verify the live menu loads and a test order message is well-formed
   (do not send real orders to the cafe while testing).

## Known constraints
- Inline script/style remain in the single page, so the CSP meta allows
  `'unsafe-inline'` for script/style; splitting into separate files would
  let this be tightened. Image/connect sources are already restricted.
- English item/category text comes from the sheet `name_en`/`category_en`
  columns (66/66 items verified live 13 Dec 2026); missing values fall back
  to Arabic. Prices are mostly blank in the sheet and render as 0.00 until
  the cafe fills them in — the total is confirmed by the cafe (see README).
