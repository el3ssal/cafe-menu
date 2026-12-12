# Contributing

- The site is a single static page in `docs/index.html` (GitHub Pages:
  `main:/docs`). Run it with `python3 -m http.server -d docs`.
- Run `node scripts/check.mjs` before opening a PR; CI runs the same checks.
- Menu data comes from a Google Sheet via Apps Script — see
  `documentation/apps-script-contract.md` for the contract. Never commit
  sheet credentials, customer data, or additional phone numbers.
- Sheet data is untrusted input: keep every rendering sink escaped
  (`escapeHtml`, `safeImageUrl`, `CSS.escape`) and test with hostile values.
- Do not add CDNs or webfonts without a documented licence recorded in
  `THIRD_PARTY_NOTICES.md`.
- Changes merge via PR with code-owner review; squash or merge commit only.
