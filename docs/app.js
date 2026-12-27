// ===== CONFIG =====
const API_URL =
  'https://script.google.com/macros/s/AKfycbyD8Wztf4gVHr9gnPuak88UXke2G89BG_sBNJcX3I6s4vUWiJuxC-FsVcn6dVmiXTRWCQ/exec';
const WHATSAPP_NUMBER = '201129305366'; // public ordering number (CAFE-30)
const CACHE_KEY = 'menu-cache';
const CACHE_VERSION = 2;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds
const POLL_INTERVAL_MS = 60 * 1000;
const FETCH_TIMEOUT_MS = 15000;

// ===== I18N =====
const STRINGS = {
  ar: {
    toggle: 'English',
    all: 'الكل',
    loading: 'جاري تحميل القائمة...',
    error: 'عذراً، حدث خطأ أثناء تحميل البيانات',
    retry: 'أعد المحاولة',
    empty: 'لا توجد مشروبات في القائمة حالياً',
    emptyCat: 'لا توجد مشروبات في هذا القسم',
    currency: 'جنيه',
    table: 'رقم الترابيزة',
    tablePh: 'رقم الترابيزة *',
    tableError: 'اكتب رقم ترابيزة صحيح (1-4 أرقام)',
    notes: 'السكر والتعليقات',
    checkout: 'إتمام الطلب ✓',
    cartEmpty: 'السلة فارغة ✨',
    add: 'إضافة',
    remove: 'إزالة',
    drink: 'مشروب',
    rights: 'جميع الحقوق محفوظة',
    priceNote: 'الإجمالي يُراجع من الكافيه قبل التنفيذ.',
    sent: 'فتحنا WhatsApp — السلة لسه محفوظة لو الطلب ما اتبعتش.',
    clear: 'تم الإرسال، امسح السلة',
    blocked: 'المتصفح منع فتح WhatsApp — السلة محفوظة، جرّب تاني.',
    msgTable: 'رقم الترابيزة',
    msgOrder: 'الطلب',
    msgNotes: 'تعليقات',
    msgTotal: 'الإجمالي',
    msgMenuStamp: 'وقت تحديث المنيو',
    soldOut: 'خلص',
  },
  en: {
    toggle: 'العربية',
    all: 'All',
    loading: 'Loading the menu...',
    error: 'Sorry, something went wrong while loading the menu.',
    retry: 'Retry',
    empty: 'No drinks on the menu right now.',
    emptyCat: 'No drinks in this category.',
    currency: 'EGP',
    table: 'Table number',
    tablePh: 'Table number *',
    tableError: 'Enter a valid table number (1-4 digits)',
    notes: 'Sugar & notes',
    checkout: 'Place order ✓',
    cartEmpty: 'Your cart is empty ✨',
    add: 'Add',
    remove: 'Remove',
    drink: 'Drink',
    rights: 'All rights reserved',
    priceNote: 'The total is confirmed by the cafe before preparation.',
    sent: 'WhatsApp was opened — your cart is kept in case the order was not sent.',
    clear: 'Sent — clear cart',
    blocked: 'The browser blocked WhatsApp — your cart is kept, please retry.',
    msgTable: 'Table number',
    msgOrder: 'Order',
    msgNotes: 'Notes',
    msgTotal: 'Total',
    msgMenuStamp: 'Menu fetched at',
    soldOut: 'Sold out',
  },
};
let lang = 'ar';
try {
  lang = localStorage.getItem('menu-lang') === 'en' ? 'en' : 'ar';
} catch (e) {
  /* private mode */
}
const t = () => STRINGS[lang];
// Sheet EN columns (name_en/category_en) fall back to Arabic when absent.
const itemName = (item) => (lang === 'en' && item.name_en ? item.name_en : item.name || t().drink);
const itemCategory = (item) =>
  lang === 'en' && item.category_en ? item.category_en : item.category || '';

// Menu-freshness stamp for the WhatsApp order: the cache/fetch time travels
// with the order, so a stale menu is visible, not silent.
const formatMenuStamp = (ts) => {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const time = new Date(ts).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `🕒 ${t().msgMenuStamp}: ${time}`;
};

// ===== ESCAPING (menu data comes from an external sheet) =====
function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
}
function safeImageUrl(value) {
  try {
    const u = new URL(String(value || ''));
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}
function wireCartButtons(root, lookup) {
  root.querySelectorAll('[data-cart-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = lookup(btn.dataset.cartId);
      if (!item) return;
      if (btn.dataset.cartAction === 'add') addToCart(item);
      else removeFromCart(item.id);
    });
  });
}

// ===== STATE / DOM =====
let allItems = [],
  activeFilter = 'all',
  cart = [],
  menuFetchedAt = null;
const $ = (id) => document.getElementById(id);
const grid = $('menu-grid'),
  loading = $('loading'),
  errorBox = $('error'),
  filters = $('filters');
const cartBar = $('cart-bar'),
  cartCount = $('cart-count'),
  cartTotal = $('cart-total');
const cartToggle = $('cart-toggle'),
  cartDropdown = $('cart-dropdown');
const cartItems = $('cart-items'),
  cartEmpty = $('cart-empty'),
  checkoutBtn = $('checkout-btn');
const tableInput = $('table-input'),
  notesInput = $('notes-input');
const sentBar = $('sent-bar'),
  sentText = $('sent-text'),
  clearCartBtn = $('clear-cart-btn');

// ===== NORMALISATION =====
// Missing available field = available (old backend). Explicit
// false/no/0/لا/خلص = sold out.
function isAvailable(item) {
  const value = item ? item.available : undefined;
  if (value === undefined || value === null || value === '') return true;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  return !['false', 'no', '0', 'لا', 'خلص'].includes(String(value).trim().toLowerCase());
}
function normalizeItems(data) {
  if (!Array.isArray(data)) return null;
  const seen = new Set(),
    out = [];
  data.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const id = raw.id === undefined || raw.id === null || raw.id === '' ? index : raw.id; // id=0 kept
    if (seen.has(String(id))) return; // duplicate ids in the sheet: keep the first
    seen.add(String(id));
    const priceNum = Number(raw.price);
    out.push({
      ...raw,
      id,
      price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
      available: isAvailable(raw),
    });
  });
  return out;
}

// ===== CART =====
function addToCart(item) {
  if (!isAvailable(item)) return; // sold out: never enters the cart
  const existing = cart.find((c) => String(c.id) === String(item.id));
  if (existing) existing.qty += 1;
  else cart.push({ ...item, qty: 1 });
  updateCartUI();
  updateCardButton(item.id);
}
function removeFromCart(itemId) {
  const existing = cart.find((c) => String(c.id) === String(itemId));
  if (existing) {
    existing.qty -= 1;
    if (existing.qty <= 0) cart = cart.filter((c) => String(c.id) !== String(itemId));
  }
  updateCartUI();
  updateCardButton(itemId);
}
const getCartTotal = () => cart.reduce((s, c) => s + c.price * c.qty, 0);
const getCartCount = () => cart.reduce((s, c) => s + c.qty, 0);
const getCartItemQty = (itemId) => {
  const f = cart.find((c) => String(c.id) === String(itemId));
  return f ? f.qty : 0;
};

function updateCartUI() {
  const count = getCartCount();
  cartBar.classList.toggle('hidden', count === 0);
  if (count === 0) {
    sentBar.classList.add('hidden');
    checkoutBtn.disabled = true;
  }
  cartCount.textContent = count;
  cartTotal.innerHTML = `${getCartTotal().toFixed(2)} <small>${escapeHtml(t().currency)}</small>`;
  renderCartDropdown();
}
function renderCartDropdown() {
  cartEmpty.textContent = t().cartEmpty;
  if (cart.length === 0) {
    cartItems.innerHTML = '';
    cartEmpty.classList.remove('hidden');
    return;
  }
  cartEmpty.classList.add('hidden');
  cartItems.innerHTML = cart
    .map(
      (c) => `
    <div class="cart-row">
      <div class="info">
        <p class="name">${escapeHtml(itemName(c))}</p>
        <p class="unit">${c.price.toFixed(2)} ${escapeHtml(t().currency)}</p>
      </div>
      <div class="stepper">
        <button type="button" data-cart-action="remove" data-cart-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t().remove)}: ${escapeHtml(itemName(c))}">−</button>
        <span class="qty-num">${c.qty}</span>
        <button type="button" data-cart-action="add" data-cart-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(t().add)}: ${escapeHtml(itemName(c))}">+</button>
      </div>
    </div>`,
    )
    .join('');
  wireCartButtons(cartItems, (id) => cart.find((c) => String(c.id) === String(id)));
}

// ===== CHECKOUT (cart is cleared only after the user confirms sending) =====
function checkout() {
  if (cart.length === 0) return;
  const tableNumber = tableInput.value.trim();
  if (!/^[0-9]{1,4}$/.test(tableNumber)) {
    showTableError();
    tableInput.focus();
    return;
  }
  const notes = notesInput.value.trim().slice(0, 200);
  const itemsList = cart
    .map((c) => `- ${itemName(c)} × ${c.qty} = ${(c.price * c.qty).toFixed(2)} ${t().currency}`)
    .join('\n');
  const stamp = formatMenuStamp(menuFetchedAt);
  const message = encodeURIComponent(
    `🔢 ${t().msgTable}: ${tableNumber}\n━━━━━━━━━━━━━━\n📋 ${t().msgOrder}:\n${itemsList}` +
      (notes ? `\n📝 ${t().msgNotes}: ${notes}` : '') +
      `\n━━━━━━━━━━━━━━\n${t().msgTotal}: ${getCartTotal().toFixed(2)} ${t().currency}` +
      (stamp ? `\n${stamp}` : ''),
  );
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const url = isMobile
    ? `whatsapp://send?phone=${WHATSAPP_NUMBER}&text=${message}`
    : `https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${message}`;
  if (isMobile) {
    window.location.href = url;
    showSentBar(t().sent);
  } else {
    const win = window.open(url, '_blank', 'noopener');
    showSentBar(win ? t().sent : t().blocked);
  }
  // Deliberately no resetCart() here: a cancelled/blocked order keeps the cart.
}
function showSentBar(text) {
  sentText.textContent = text;
  clearCartBtn.textContent = t().clear;
  sentBar.classList.remove('hidden');
}
function resetCart() {
  cart = [];
  tableInput.value = '';
  notesInput.value = '';
  sentBar.classList.add('hidden');
  updateCartUI();
  document
    .querySelectorAll('#menu-grid .card')
    .forEach((card) => updateCardButton(card.dataset.id));
}
const showTableError = () => {
  const e = $('table-error');
  e.textContent = t().tableError;
  e.classList.remove('hidden');
  tableInput.setAttribute('aria-invalid', 'true');
};
const updateCheckoutButton = () => {
  const ok = /^[0-9]{1,4}$/.test(tableInput.value.trim());
  if (ok) {
    $('table-error').classList.add('hidden');
    tableInput.setAttribute('aria-invalid', 'false');
  }
  checkoutBtn.disabled = !/^[0-9]{1,4}$/.test(tableInput.value.trim());
};

// ===== CARD BUTTON =====
function cardButtonHtml(id, name, available = true) {
  if (!available)
    return `<button type="button" class="btn-sold-out" disabled aria-disabled="true">${escapeHtml(t().soldOut)}</button>`;
  const qty = getCartItemQty(id);
  if (qty > 0)
    return `
    <div class="qty-row">
      <button type="button" data-cart-action="remove" data-cart-id="${escapeHtml(id)}" class="btn-remove" aria-label="${escapeHtml(t().remove)}: ${escapeHtml(name)}">− ${escapeHtml(t().remove)}</button>
      <span class="qty-num">${qty}</span>
      <button type="button" data-cart-action="add" data-cart-id="${escapeHtml(id)}" class="btn-order" aria-label="${escapeHtml(t().add)}: ${escapeHtml(name)}">+ ${escapeHtml(t().add)}</button>
    </div>`;
  return `<button type="button" data-cart-action="add" data-cart-id="${escapeHtml(id)}" class="btn-order" aria-label="${escapeHtml(t().add)}: ${escapeHtml(name)}">+ ${escapeHtml(t().add)}</button>`;
}
function updateCardButton(itemId) {
  const card = document.querySelector(`#menu-grid .card[data-id="${CSS.escape(String(itemId))}"]`);
  if (!card) return;
  const container = card.querySelector('.btn-container');
  if (!container) return;
  const item = allItems.find((i) => String(i.id) === String(itemId)) || {
    id: itemId,
    name: card.dataset.name,
  };
  container.innerHTML = cardButtonHtml(item.id, itemName(item), isAvailable(item));
  wireCartButtons(container, () => item);
}

// ===== FETCH (guarded cache parse + TTL + timeout) =====
function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== CACHE_VERSION || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    const items = normalizeItems(parsed.items);
    return items === null ? null : { items, ts: parsed.ts };
  } catch (e) {
    try {
      sessionStorage.removeItem(CACHE_KEY);
    } catch (_) {
      /* ignore */
    }
    return null;
  }
}
let fetchInFlight = false;
async function fetchMenu(background = false) {
  if (fetchInFlight) return;
  const cached = background ? null : readCache();
  if (cached) {
    loading.classList.add('hidden');
    errorBox.classList.add('hidden');
    allItems = cached.items;
    menuFetchedAt = cached.ts;
    renderFilters();
    applyFilter();
    return;
  }
  if (!background) {
    loading.classList.remove('hidden');
    grid.innerHTML = '';
    errorBox.classList.add('hidden');
  }
  fetchInFlight = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, { signal: controller.signal });
    if (!res.ok) throw new Error('Network error');
    const items = normalizeItems(await res.json());
    if (items === null) throw new Error('Unexpected response shape');
    try {
      menuFetchedAt = Date.now();
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ v: CACHE_VERSION, ts: menuFetchedAt, items }),
      );
    } catch (e) {
      /* storage full/blocked: menu still renders */
    }
    loading.classList.add('hidden');
    errorBox.classList.add('hidden');
    allItems = items;
    // Items that sold out since the cart was built leave the cart, so an
    // order is never sent with a sold-out item.
    const soldOutIds = new Set(items.filter((i) => !isAvailable(i)).map((i) => String(i.id)));
    if (cart.some((c) => soldOutIds.has(String(c.id)))) {
      cart = cart.filter((c) => !soldOutIds.has(String(c.id)));
      updateCartUI();
    }
    renderFilters();
    applyFilter();
  } catch (err) {
    console.error(err);
    loading.classList.add('hidden');
    if (!background) errorBox.classList.remove('hidden'); // keep shown menu on refresh failure
  } finally {
    clearTimeout(timer);
    fetchInFlight = false;
  }
}

// ===== FILTERS / RENDER =====
function renderFilters() {
  filters.innerHTML = '';
  const categories = [...new Set(allItems.map((i) => i.category).filter(Boolean))];
  const make = (value, label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-btn' + (activeFilter === value ? ' active' : '');
    btn.dataset.filter = value;
    btn.textContent = label;
    btn.setAttribute('aria-pressed', String(activeFilter === value));
    btn.addEventListener('click', () => {
      activeFilter = value;
      renderFilters();
      applyFilter();
    });
    filters.appendChild(btn);
  };
  make('all', t().all);
  categories.forEach((cat) => {
    const sample = allItems.find((i) => i.category === cat);
    make(cat, itemCategory(sample) || cat);
  });
}
function applyFilter() {
  renderItems(
    activeFilter === 'all' ? allItems : allItems.filter((i) => i.category === activeFilter),
  );
}
function renderItems(items) {
  if (items.length === 0) {
    grid.innerHTML = `<div class="empty"><span class="big" aria-hidden="true">📭</span><p>${escapeHtml(allItems.length ? t().emptyCat : t().empty)}</p></div>`;
    return;
  }
  grid.innerHTML = '';
  items.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'card' + (isAvailable(item) ? '' : ' sold-out');
    const name = itemName(item),
      category = itemCategory(item),
      imageUrl = safeImageUrl(item.image_url);
    card.dataset.id = item.id;
    card.dataset.name = item.name || '';
    card.innerHTML = `
      <div class="card-img-wrapper">
        ${
          imageUrl
            ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(name)}" loading="lazy" referrerpolicy="no-referrer" />`
            : '<div class="img-placeholder" aria-hidden="true">☕</div>'
        }
        ${category ? `<span class="category-badge">${escapeHtml(category)}</span>` : ''}
        ${isAvailable(item) ? '' : `<span class="sold-out-badge">${escapeHtml(t().soldOut)}</span>`}
      </div>
      <div class="card-body">
        <h2>${escapeHtml(name)}</h2>
        <p class="price">${item.price.toFixed(2)} <small>${escapeHtml(t().currency)}</small></p>
        <div class="btn-container">${cardButtonHtml(item.id, name, isAvailable(item))}</div>
      </div>`;
    wireCartButtons(card, () => item);
    const img = card.querySelector('img');
    if (img)
      img.addEventListener('error', () => {
        const ph = document.createElement('div');
        ph.className = 'img-placeholder';
        ph.setAttribute('aria-hidden', 'true');
        ph.textContent = '☕';
        img.replaceWith(ph); // badge survives
      });
    grid.appendChild(card);
  });
}

// ===== LANGUAGE =====
function applyLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('lang-toggle').textContent = t().toggle;
  $('loading-text').textContent = t().loading;
  $('error-text').textContent = t().error;
  $('retry-btn').textContent = t().retry;
  $('table-label').textContent = t().table;
  tableInput.placeholder = t().tablePh;
  $('notes-label').textContent = t().notes;
  notesInput.placeholder = t().notes;
  checkoutBtn.textContent = t().checkout;
  $('rights').textContent = t().rights;
  $('price-note').textContent = t().priceNote;
  if (!sentBar.classList.contains('hidden')) showSentBar(t().sent);
  if (allItems.length) {
    renderFilters();
    applyFilter();
  }
  updateCartUI();
}

// ===== EVENTS / INIT =====
$('lang-toggle').addEventListener('click', () => {
  lang = lang === 'ar' ? 'en' : 'ar';
  try {
    localStorage.setItem('menu-lang', lang);
  } catch (e) {
    /* ignore */
  }
  applyLanguage();
});
$('retry-btn').addEventListener('click', () => fetchMenu());
cartToggle.addEventListener('click', () => {
  const open = cartDropdown.classList.toggle('hidden') === false;
  cartToggle.setAttribute('aria-expanded', String(open));
});
checkoutBtn.addEventListener('click', checkout);
clearCartBtn.addEventListener('click', resetCart);
tableInput.addEventListener('input', updateCheckoutButton);
document.addEventListener('click', (e) => {
  if (!e.target.isConnected) return;
  if (
    !cartDropdown.classList.contains('hidden') &&
    !cartDropdown.contains(e.target) &&
    !cartToggle.contains(e.target)
  ) {
    cartDropdown.classList.add('hidden');
    cartToggle.setAttribute('aria-expanded', 'false');
  }
});
$('year').textContent = new Date().getFullYear();
applyLanguage();
fetchMenu();
// Keep an open menu fresh: poll every minute (visible tabs only) and
// refetch when the customer returns to the tab.
setInterval(() => {
  if (!document.hidden) fetchMenu(true);
}, POLL_INTERVAL_MS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) fetchMenu(true);
});
