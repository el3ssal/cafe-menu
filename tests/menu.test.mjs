// Behavioral tests for the pure logic inline in docs/index.html (escaping,
// sheet-data normalisation, cart arithmetic, bilingual strings). Extracted
// between stable markers and run in a vm; no DOM, no network, no endpoint.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'docs/app.js'), 'utf8');
function sliceBetween(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a);
  assert.ok(a !== -1 && b > a, `markers not found: ${start} .. ${end}`);
  return html.slice(a, b);
}
const store = new Map();
const ctx = vm.createContext({
  console,
  URL,
  localStorage: {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  },
  // Cart functions call these DOM updaters; stub them out.
  updateCartUI: () => {},
  updateCardButton: () => {},
});
vm.runInContext(
  sliceBetween('const STRINGS', '// ===== ESCAPING') +
    sliceBetween('function escapeHtml', 'function wireCartButtons') +
    'let cart = [];\n' +
    sliceBetween('function isAvailable', 'function updateCartUI') +
    ';globalThis.__x = { STRINGS, escapeHtml, safeImageUrl, normalizeItems,' +
    ' addToCart, removeFromCart, getCartTotal, getCartCount, getCartItemQty, isAvailable,' +
    ' itemName, itemCategory, formatMenuStamp, setLang: (v) => { lang = v; } };',
  ctx,
);
const x = ctx.__x;

// Bilingual strings stay in sync (every AR key has an EN twin and back).
assert.deepStrictEqual(Object.keys(x.STRINGS.ar).sort(), Object.keys(x.STRINGS.en).sort());
for (const lang of ['ar', 'en'])
  for (const value of Object.values(x.STRINGS[lang])) assert.ok(String(value).trim());

// Sheet data is untrusted: escaping and https-only images.
assert.strictEqual(
  x.escapeHtml('<img src=x onerror="pwn">\'&'),
  '&lt;img src=x onerror=&quot;pwn&quot;&gt;&#39;&amp;',
);
assert.strictEqual(x.escapeHtml(null), '');
assert.strictEqual(x.safeImageUrl('https://example.com/a.png'), 'https://example.com/a.png');
assert.strictEqual(x.safeImageUrl('http://example.com/a.png'), '');
assert.strictEqual(x.safeImageUrl('javascript:alert(1)'), '');
assert.strictEqual(x.safeImageUrl('not a url'), '');

// Normalisation: bad shape, duplicate ids (first wins), id=0 kept,
// missing id falls back to index, hostile prices clamp to 0.
assert.strictEqual(x.normalizeItems('nope'), null);
assert.strictEqual(x.normalizeItems(null), null);
const items = x.normalizeItems([
  { id: 0, name: 'A', price: '10.5' },
  { id: '0', name: 'dupe', price: 1 },
  { name: 'B', price: -3 },
  { id: 'c', name: 'C', price: 'abc' },
  null,
  'junk',
]);
assert.deepStrictEqual(
  Array.from(items, (i) => [String(i.id), i.name, i.price]),
  [
    ['0', 'A', 10.5],
    ['2', 'B', 0],
    ['c', 'C', 0],
  ],
);

// EN sheet columns fall back to Arabic when absent/blank.
x.setLang('en');
assert.strictEqual(x.itemName({ name: 'قهوة', name_en: 'Coffee' }), 'Coffee');
assert.strictEqual(x.itemName({ name: 'قهوة', name_en: '' }), 'قهوة');
assert.strictEqual(x.itemCategory({ category: 'مشروبات', category_en: 'Drinks' }), 'Drinks');
x.setLang('ar');
assert.strictEqual(x.itemName({ name: 'قهوة', name_en: 'Coffee' }), 'قهوة');

// Cart arithmetic: add merges by id (string/number-insensitive),
// remove decrements and drops at zero, totals follow.
x.addToCart({ id: 1, name: 'A', price: 10 });
x.addToCart({ id: '1', name: 'A', price: 10 });
x.addToCart({ id: 2, name: 'B', price: 2.5 });
assert.strictEqual(x.getCartCount(), 3);
assert.strictEqual(x.getCartTotal(), 22.5);
assert.strictEqual(x.getCartItemQty('1'), 2);
x.removeFromCart(1);
assert.strictEqual(x.getCartItemQty(1), 1);
x.removeFromCart(1);
x.removeFromCart(99); // unknown id: no-op, no throw
assert.strictEqual(x.getCartItemQty(1), 0);
assert.strictEqual(x.getCartTotal(), 2.5);

// Menu-freshness stamp: fetch time travels with the WhatsApp order.
x.setLang('en');
assert.match(x.formatMenuStamp(Date.UTC(2026, 11, 27, 10, 5)), /^🕒 Menu fetched at: \d{2}:\d{2}$/);
x.setLang('ar');
assert.match(x.formatMenuStamp(Date.UTC(2026, 11, 27, 10, 5)), /^🕒 وقت تحديث المنيو: /);
assert.strictEqual(x.formatMenuStamp(null), '');
assert.strictEqual(x.formatMenuStamp(0), '');
assert.strictEqual(x.formatMenuStamp(NaN), '');

// Sold-out availability: missing field = available (old backend),
// explicit false/no/0/لا/خلص = sold out, anything else = available.
assert.strictEqual(x.isAvailable({}), true);
assert.strictEqual(x.isAvailable({ available: '' }), true);
assert.strictEqual(x.isAvailable({ available: true }), true);
assert.strictEqual(x.isAvailable({ available: 'yes' }), true);
for (const v of [false, 'false', 'no', 0, '0', 'لا', 'خلص'])
  assert.strictEqual(x.isAvailable({ available: v }), false, String(v));
const norm = x.normalizeItems([
  { id: 1, name: 'A', price: 5 },
  { id: 2, name: 'B', price: 5, available: 'خلص' },
]);
assert.deepStrictEqual(
  Array.from(norm, (i) => i.available),
  [true, false],
);
// Sold-out items never enter the cart.
const before = x.getCartCount();
x.addToCart({ id: 77, name: 'Gone', price: 9, available: false });
assert.strictEqual(x.getCartCount(), before);
assert.strictEqual(x.STRINGS.ar.soldOut, 'خلص');
assert.strictEqual(x.STRINGS.en.soldOut, 'Sold out');

console.log('menu tests OK');
