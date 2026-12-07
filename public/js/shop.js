renderNav('index.html');

let products = [];
let cart = JSON.parse(localStorage.getItem('cart') || '[]'); // [{productId, quantity}]
let coupon = '';

const saveCart = () => {
  localStorage.setItem('cart', JSON.stringify(cart));
  document.getElementById('cartCount').textContent = cart.reduce((s, l) => s + l.quantity, 0);
};

async function loadProducts() {
  const search = document.getElementById('search').value;
  const category = document.getElementById('category').value;
  const qs = new URLSearchParams({ search, category });
  products = await api('/api/products?' + qs);
  document.getElementById('resultCount').textContent =
    `${products.length} product${products.length === 1 ? '' : 's'}${category ? ' in ' + category : ''}${search ? ' matching “' + search + '”' : ''}`;
  document.getElementById('products').innerHTML = products.length
    ? products.map((p) => `
      <article class="card">
        <div class="thumb" style="--tint:${productTint(p)}">${productIcon(p)}</div>
        <div class="info">
          <div class="cat">${esc(p.category)}</div>
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.description)}</p>
          <div class="buy">
            <div>
              <div class="price">${rs(p.price)}</div>
              <div class="stock ${p.stock < 1 ? 'out' : ''}">${p.stock > 0 ? p.stock + ' in stock' : 'Out of stock'}</div>
            </div>
            <button class="btn small" ${p.stock < 1 ? 'disabled' : ''} onclick="addToCart(${p.id})">Add to cart</button>
          </div>
        </div>
      </article>`).join('')
    : '<div class="empty">No products match your search.</div>';
}

function addToCart(id) {
  const line = cart.find((l) => l.productId === id);
  if (line) line.quantity++;
  else cart.push({ productId: id, quantity: 1 });
  saveCart();
  openCart();
}

async function renderCart() {
  const all = await api('/api/products');
  cart = cart.filter((l) => all.some((p) => p.id === l.productId));
  saveCart();
  document.getElementById('lines').innerHTML = cart.length
    ? cart.map((l) => {
        const p = all.find((x) => x.id === l.productId);
        return `<div class="line"><span class="mini" style="--tint:${productTint(p)}">${productIcon(p)}</span>
          <span class="nm">${esc(p.name)}<br><small>${rs(p.price)} each</small></span>
          <input type="number" min="1" max="${p.stock}" value="${l.quantity}" onchange="setQty(${p.id}, this.value)" aria-label="Quantity" />
          <button class="icon-btn" onclick="removeLine(${p.id})" aria-label="Remove">${icon('close')}</button></div>`;
      }).join('')
    : '<div class="empty" style="margin-top:16px">Your cart is empty.</div>';
  await renderTotals();
}

async function renderTotals() {
  const el = document.getElementById('totals');
  if (!cart.length) { el.innerHTML = ''; return; }
  try {
    const q = await api('/api/orders/quote', { method: 'POST', body: { items: cart, couponCode: coupon } });
    el.innerHTML = `<div><span>Subtotal</span><span>${rs(q.subtotal)}</span></div>
      <div class="${q.discount ? 'disc' : ''}"><span>Discount <small>(${esc(q.discountName)})</small></span><span>− ${rs(q.discount)}</span></div>
      <div class="grand"><span>Total</span><span>${rs(q.total)}</span></div>`;
  } catch (e) {
    coupon = '';
    el.innerHTML = `<div class="msg err">${esc(e.message)}</div>`;
  }
}

function setQty(id, v) {
  const line = cart.find((l) => l.productId === id);
  line.quantity = Math.max(1, parseInt(v, 10) || 1);
  saveCart(); renderTotals();
}
function removeLine(id) {
  cart = cart.filter((l) => l.productId !== id);
  saveCart(); renderCart();
}
function openCart() {
  document.getElementById('drawer').classList.add('open');
  document.getElementById('backdrop').classList.add('open');
  renderCart();
}
function closeCart() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('backdrop').classList.remove('open');
}

document.getElementById('cartBtn').onclick = openCart;
document.getElementById('closeCart').innerHTML = icon('close');
document.getElementById('closeCart').onclick = closeCart;
document.getElementById('backdrop').onclick = closeCart;
document.getElementById('applyCoupon').onclick = () => { coupon = document.getElementById('coupon').value.trim(); renderTotals(); };
document.getElementById('search').oninput = loadProducts;
document.getElementById('category').onchange = loadProducts;

document.getElementById('checkoutForm').onsubmit = async (ev) => {
  ev.preventDefault();
  const msg = document.getElementById('checkoutMsg');
  const form = Object.fromEntries(new FormData(ev.target));
  try {
    const order = await api('/api/orders', { method: 'POST', body: { ...form, items: cart, couponCode: coupon } });
    showMsg(msg, `Order #${order.id} placed. Total ${rs(order.total)} – ${order.paymentMethod} (${order.paymentReference}). Status: ${order.status}`);
    cart = []; coupon = ''; saveCart();
    document.getElementById('lines').innerHTML = '<div class="empty" style="margin-top:16px">Your cart is empty.</div>';
    document.getElementById('totals').innerHTML = '';
    loadProducts();
  } catch (e) {
    showMsg(msg, e.message, false);
  }
};

(async () => {
  const [cats, pays, coupons] = await Promise.all([
    api('/api/products/categories'), api('/api/meta/payment-methods'), api('/api/meta/coupons'),
  ]);
  document.getElementById('category').innerHTML += cats.map((c) => `<option>${esc(c)}</option>`).join('');
  document.getElementById('payment').innerHTML = pays.map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join('');
  document.getElementById('coupons').innerHTML = 'Available codes: ' + coupons.map((c) => `<b title="${esc(c.description)}">${esc(c.code)}</b>`).join(', ');
  saveCart();
  loadProducts();
})();
