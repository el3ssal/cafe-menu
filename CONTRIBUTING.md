# Contributing

- The site is static in `docs/` (`index.html` + `app.js` + `style.css`;
  GitHub Pages: `main:/docs`). Run it with `python3 -m http.server -d docs`.
  Keep script/style external — no inline script, style block, `style=`
  attributes, or inline handlers — so the CSP stays free of
  `'unsafe-inline'`.
- Run `node scripts/check.mjs` before opening a PR; CI runs the same checks.
- Menu data comes from a Google Sheet via Apps Script — see
  `documentation/apps-script-contract.md` for the contract and
  `backend/Code.gs` for the (reconstructed) backend source. Never commit
  sheet credentials or ids, customer data, or additional phone numbers.
- Sheet data is untrusted input: keep every rendering sink escaped
  (`escapeHtml`, `safeImageUrl`, `CSS.escape`) and test with hostile values.
- Do not add CDNs or webfonts without a documented licence recorded in
  `THIRD_PARTY_NOTICES.md`.
- Changes merge via PR with code-owner review; squash or merge commit only.

## Formatting

JavaScript/CSS are formatted with Prettier, pinned so every machine
produces identical output. The site itself stays dependency-free —
Prettier is a dev-only tool fetched on demand, never shipped:

```bash
npx --yes prettier@3.10.2 --write "**/*.{js,mjs,css}"
npx --yes prettier@3.10.2 --check "**/*.{js,mjs,css}"   # what CI runs
```

Scope is code only: hand-maintained bilingual HTML/Markdown/YAML and
generated/data JSON are excluded via `.prettierignore` (reformatting
them would churn RTL content and data without changing behavior).
Config lives in `.prettierrc.json` and matches `.editorconfig`.

Run the behavioral tests with `node tests/menu.test.mjs`; CI runs them too.
