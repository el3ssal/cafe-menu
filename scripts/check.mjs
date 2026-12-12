// Static checks for the cafe menu page. No network, no client endpoint.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok' : 'FAIL'} - ${name}`); if (!ok) failures++; };

// Extracted JS must parse.
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
check('exactly one inline script block', scripts.length === 1);
try { new vm.Script(scripts[0]); check('inline JS parses (node --check equivalent)', true); }
catch (e) { check(`inline JS parses: ${e.message}`, false); }

check('no Tailwind CDN', !/tailwindcss\.com/.test(html));
check('no external script/style/font loads', !/<script[^>]+src=|<link[^>]+rel="(?:stylesheet|preconnect)"/.test(html));
check('.hidden defined in static CSS', /\.hidden\{display:none!important\}/.test(html));
check('undocumented font gone', !/AA-MAJARA/.test(html));
check('zoom allowed (no user-scalable=no / maximum-scale)', !/user-scalable=no|maximum-scale/.test(html));
check('CSS.escape used for itemId selector', /CSS\.escape\(String\(itemId\)\)/.test(html));
check('guarded cache parse + TTL', /CACHE_TTL_MS/.test(html) && /JSON\.parse\(raw\)/.test(html));
check('cart not auto-cleared on checkout', !/window\.open\(url[^)]*\);\s*resetCart/.test(html) && /clearCartBtn/.test(html));
check('EN toggle + sheet EN fallback', /name_en/.test(html) && /category_en/.test(html) && /lang-toggle/.test(html));
check('escaping helpers present', /escapeHtml/.test(html) && /safeImageUrl/.test(html));
check('images https-only + no-referrer', /u\.protocol === 'https:'/.test(html) && /referrerpolicy="no-referrer"/.test(html));

// Exactly one WhatsApp number literal in the page, and it is the confirmed one.
const numbers = html.match(/\b20\d{10}\b/g) || [];
check('exactly one phone-number literal', numbers.length === 1);
check('ordering number is the confirmed public one', numbers[0] === '201129305366');

check('table-number error is explicit + aria-linked', /table-error/.test(html) && /aria-describedby="table-error"/.test(html) && /tableError/.test(html));
if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all checks passed');
