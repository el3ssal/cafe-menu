// Static checks for the cafe menu page. No network, no client endpoint.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const html = read('../docs/index.html');
const js = read('../docs/app.js');
const css = read('../docs/style.css');
const backend = read('../backend/Code.gs');
let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'ok' : 'FAIL'} - ${name}`);
  if (!ok) failures++;
};

// External script/style only, so the CSP needs no 'unsafe-inline'.
check('no inline <script> block', !/<script(?![^>]+src=)[^>]*>/.test(html));
check('no inline <style> block', !/<style[\s>]/.test(html));
check('no style= attributes', !/\sstyle=/.test(html));
check('no inline event handlers', !/\son(click|load|error|submit|input|change)=/.test(html));
check(
  'app.js and style.css are linked',
  /<script src="app\.js"><\/script>/.test(html) &&
    /<link rel="stylesheet" href="style\.css" \/>/.test(html),
);
const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
check(
  'CSP present without unsafe-inline/unsafe-eval',
  csp !== '' && !/unsafe-inline|unsafe-eval/.test(csp),
);
check(
  "CSP script-src/style-src are 'self' only",
  /script-src 'self'(;|$)/.test(csp) && /style-src 'self'(;|$)/.test(csp),
);
check(
  'CSP connect-src limited to Apps Script hosts',
  /connect-src https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com(;|$)/.test(
    csp,
  ),
);

try {
  new vm.Script(js);
  check('docs/app.js parses', true);
} catch (e) {
  check(`docs/app.js parses: ${e.message}`, false);
}

check('no Tailwind CDN', !/tailwindcss\.com/.test(html + js + css));
check(
  'no external script/style/font loads',
  !/<script[^>]+src="https?:|<link[^>]+href="https?:[^>]+rel="stylesheet"|@import|url\(\s*https?:/.test(
    html + css,
  ),
);
check(
  '.hidden defined in static CSS',
  /\.hidden\s*\{\s*display:\s*none\s*!important;?\s*\}/.test(css),
);
check(
  'former inline styles are CSS rules',
  /\.noscript-note\s*\{\s*text-align:\s*center;?\s*\}/.test(css) &&
    /#table-error\s*\{\s*color:\s*#b71c1c/.test(css),
);
check('undocumented font gone', !/AA-MAJARA/.test(html + js + css));
check(
  'zoom allowed (no user-scalable=no / maximum-scale)',
  !/user-scalable=no|maximum-scale/.test(html),
);
check('CSS.escape used for itemId selector', /CSS\.escape\(String\(itemId\)\)/.test(js));
check('guarded cache parse + TTL', /CACHE_TTL_MS/.test(js) && /JSON\.parse\(raw\)/.test(js));
check(
  'WhatsApp order carries menu fetch-time stamp',
  /formatMenuStamp\(menuFetchedAt\)/.test(js) && /msgMenuStamp/.test(js),
);
check(
  'cart not auto-cleared on checkout',
  !/window\.open\(url[^)]*\);\s*resetCart/.test(js) && /clearCartBtn/.test(js),
);
check(
  'EN toggle + sheet EN fallback',
  /name_en/.test(js) && /category_en/.test(js) && /lang-toggle/.test(html + js),
);
check('escaping helpers present', /escapeHtml/.test(js) && /safeImageUrl/.test(js));
check(
  'images https-only + no-referrer',
  /u\.protocol === 'https:'/.test(js) && /referrerpolicy="no-referrer"/.test(js),
);

// Exactly one WhatsApp number literal in the client, and it is the confirmed one.
const numbers = (html + js).match(/\b20\d{10}\b/g) || [];
check('exactly one phone-number literal', numbers.length === 1);
check('ordering number is the confirmed public one', numbers[0] === '201129305366');

check(
  'table-number error is explicit + aria-linked',
  /table-error/.test(html) && /aria-describedby="table-error"/.test(html) && /tableError/.test(js),
);

// Backend source is documented in-repo, read-only, and carries no secrets.
try {
  new vm.Script(backend);
  check('backend/Code.gs parses as JS', true);
} catch (e) {
  check(`backend/Code.gs parses as JS: ${e.message}`, false);
}
check(
  'backend is a read-only doGet (no doPost)',
  /function doGet\(/.test(backend) && !/function doPost\(/.test(backend),
);
check(
  'backend whitelists the contract fields',
  ['id', 'name', 'name_en', 'category', 'category_en', 'price', 'image_url', 'available'].every(
    (f) => backend.includes(`'${f}'`),
  ),
);
check('backend marked as reconstructed, not the original', /RECONSTRUCTED SOURCE/.test(backend));
check(
  'backend has no spreadsheet id / credential literals',
  !/openById\(\s*['"]/.test(backend) &&
    !/\bAKfyc[\w-]+/.test(backend) &&
    !/(password|secret|api[_-]?key)\s*[:=]\s*['"][^'"]+['"]/i.test(backend),
);

check('backend cache is 15s', /CACHE_SECONDS = 15/.test(backend));
check('frontend cache TTL is 60s', /CACHE_TTL_MS = 60 \* 1000/.test(js));
check(
  'polling + visibilitychange refresh',
  /POLL_INTERVAL_MS/.test(js) && /visibilitychange/.test(js) && /fetchMenu\(true\)/.test(js),
);
check(
  'sold-out badge + disabled button + cart removal',
  /sold-out-badge/.test(js) &&
    /btn-sold-out/.test(js) &&
    /soldOutIds/.test(js) &&
    /soldOut: 'خلص'/.test(js),
);

if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log('all checks passed');
