// Shared helpers for all pages (presentation tier)
const api = async (url, options = {}) => {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};

const rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showMsg(el, text, ok = true) {
  el.innerHTML = `<div class="msg ${ok ? 'ok' : 'err'}">${esc(text)}</div>`;
}

function renderNav(active) {
  const links = [
    ['index.html', 'Shop'],
    ['admin.html', 'Admin'],
    ['solid.html', 'SOLID Principles'],
    ['architecture.html', 'Architecture'],
  ];
  document.getElementById('nav').innerHTML = links
    .map(([href, label]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`)
    .join('');
}

// ---------- line icons (stroke SVG) ----------
const svg = (paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICONS = {
  headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  watch: '<circle cx="12" cy="12" r="6"/><path d="M12 10v2l1 1"/><path d="m16.1 7.7-.8-4.1a2 2 0 0 0-2-1.6h-2.7a2 2 0 0 0-2 1.6l-.8 4.1"/><path d="m7.9 16.4.8 4a2 2 0 0 0 2 1.6h2.7a2 2 0 0 0 2-1.6l.8-4"/>',
  shirt: '<path d="M20.4 3.5 16 2a4 4 0 0 1-8 0L3.6 3.5a2 2 0 0 0-1.3 2.2l.6 3.5a1 1 0 0 0 1 .8H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.2a1 1 0 0 0 1-.8l.6-3.5a2 2 0 0 0-1.3-2.2z"/>',
  jeans: '<path d="M6 2h12l1.5 20h-5.5L12 10l-2 12H4.5z"/><path d="M6.2 6h11.6"/><path d="M12 6v4"/>',
  shoe: '<path d="M2 17v-5l4.5-1 2.5-3.5 3 2.5c2 1.5 4.5 2 7.5 2.6A2 2 0 0 1 21.5 14.5V17a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/><path d="M2 15h19.5"/><path d="M11 10.2 10 12"/><path d="M13.3 11.5l-1 1.6"/>',
  backpack: '<path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M8 10h8"/><path d="M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  mug: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  lamp: '<path d="m14 5-3 3 2 7 8-8-7-2Z"/><path d="m14 5-3 3-3-3 3-3 3 3Z"/><path d="M9.5 6.5 4 12l3 6"/><path d="M3 22v-2c0-1.1.9-2 2-2h4a2 2 0 0 1 2 2v2H3Z"/>',
  speaker: '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6" r="1"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  laptop: '<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22v-8h6v8"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};
const icon = (name) => svg(ICONS[name] || ICONS.box);

// picks an icon from the product name first, then from its category
const KEYWORDS = [
  [/headphone|earbud|earphone/i, 'headphones'], [/watch/i, 'watch'], [/shirt|tee|hoodie|jacket/i, 'shirt'],
  [/jean|trouser|pant/i, 'jeans'], [/shoe|sneaker|boot/i, 'shoe'], [/backpack|bag/i, 'backpack'],
  [/mug|cup|coffee/i, 'mug'], [/lamp|light/i, 'lamp'], [/speaker/i, 'speaker'], [/phone|mobile/i, 'phone'],
  [/laptop|notebook|computer/i, 'laptop'], [/book/i, 'book'],
];
const CATEGORY_ICON = { electronics: 'speaker', clothing: 'shirt', footwear: 'shoe', accessories: 'backpack', home: 'home', books: 'book' };
const CATEGORY_TINT = { electronics: '#e9ecef', clothing: '#f1e9e4', footwear: '#e8ede6', accessories: '#efeadf', home: '#ebe8f0', books: '#f0ece2' };

function productIcon(p) {
  const hit = KEYWORDS.find(([re]) => re.test(p.name || ''));
  return icon(hit ? hit[1] : CATEGORY_ICON[(p.category || '').toLowerCase()] || 'box');
}
const productTint = (p) => CATEGORY_TINT[(p.category || '').toLowerCase()] || '#efede8';
