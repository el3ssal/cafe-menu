# Changelog

All notable changes to this project are documented here, following
[Keep a Changelog](https://keepachangelog.com/). No releases have been
published yet.

## [Unreleased]
### Added
- WhatsApp order message now carries the menu fetch time, so a menu
  served from the 5-minute cache is visibly dated instead of silently
  stale (suggestion by Abdullah Naseer on dev.to).
- `backend/Code.gs`: Apps Script backend source reconstructed from the
  client contract (read-only `doGet`, whitelisted sheet columns, no secrets
  or sheet id committed). Not the recovered original — verify the sheet
  tab/layout and deployment settings before redeploying from it.

- Formatter adopted for JS/CSS: pinned Prettier 3.10.2 config
  (`.prettierrc.json` + `.prettierignore`, code-only scope) checked
  in CI; existing JS/CSS reformatted mechanically, no behavior change.
- Behavioral menu tests added (`tests/menu.test.mjs`: escaping,
  normalisation, cart, bilingual parity), run in CI.

### Changed
- Split the page's inline script/style into `docs/app.js` and
  `docs/style.css` (including the two former `style=` attributes), so the
  CSP no longer allows `'unsafe-inline'` for script or style.
- Moved the site to `docs/` for GitHub Pages (`main:/docs`); replaced the
  Tailwind Play CDN with static CSS and system fonts.
- Added an Arabic/English UI toggle with sheet `name_en`/`category_en`
  fallback to Arabic.
- Session cache now has a schema version and a 5-minute TTL; corrupted
  cache and malformed responses are handled with a retryable error.
- The cart is kept after opening WhatsApp and cleared only on user
  confirmation; the single confirmed public ordering number is used.
### Removed
- Undocumented display font, font shortcut/preview junk files, and the
  second phone number that was sitting in a code comment.
