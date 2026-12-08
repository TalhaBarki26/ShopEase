renderNav('admin.html');

// the session ended (expired or logged out in another tab) -> back to the login page
async function adminApi(url, options) {
  try {
    return await api(url, options);
  } catch (e) {
    if (/Admin login required/.test(e.message)) location.href = 'login.html';
    throw e;
  }
}

document.getElementById('logoutBtn').onclick = async () => {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  location.href = 'login.html';
};

const form = document.getElementById('productForm');
const msg = document.getElementById('formMsg');

async function loadTable() {
  const products = await api('/api/products');
  document.getElementById('rows').innerHTML = products.map((p) => `
    <tr>
      <td class="id">${p.id}</td><td><span class="mini" style="--tint:${productTint(p)}">${productIcon(p)}</span></td>
      <td><b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td class="num">${rs(p.price)}</td><td class="num">${p.stock}</td>
      <td class="actions"><button class="btn secondary small" onclick="editProduct(${p.id})">Edit</button>
          <button class="btn danger small" onclick="deleteProduct(${p.id}, '${esc(p.name).replace(/'/g, '')}')">Delete</button></td>
    </tr>`).join('');

  const orders = await adminApi('/api/orders');
  document.getElementById('orders').innerHTML = orders.length
    ? orders.map((o) => `
      <tr><td class="id">${o.id}</td><td>${esc(o.customerName)}<br><small>${esc(o.email)}</small></td>
        <td>${o.lines.map((l) => `${l.quantity} × ${esc(l.name)}`).join('<br>')}</td>
        <td class="num">${o.discount ? rs(o.discount) : '–'}</td><td class="num"><b>${rs(o.total)}</b></td>
        <td>${esc(o.paymentMethod)}<br><small>${esc(o.paymentReference)}</small></td>
        <td><span class="badge ${o.status === 'PAID' ? 'paid' : 'pending'}">${o.status.replace(/_/g, ' ')}</span></td></tr>`).join('')
    : '<tr><td colspan="7" style="color:var(--muted)">No orders yet.</td></tr>';

  const n = await adminApi('/api/meta/notifications');
  const all = [...n.email, ...n.sms];
  document.getElementById('notes').textContent = all.length ? all.join('\n') : 'No notifications yet.';
}

function resetForm() {
  form.reset();
  form.id.value = '';
  document.getElementById('formTitle').textContent = 'Add new product (Create)';
  document.getElementById('saveBtn').textContent = 'Create product';
  document.getElementById('cancelEdit').style.display = 'none';
}

async function editProduct(id) {
  const p = await api('/api/products/' + id);
  for (const k of ['id', 'name', 'category', 'price', 'stock', 'imageUrl', 'description']) form[k].value = p[k];
  document.getElementById('formTitle').textContent = `Edit product #${id} (Update)`;
  document.getElementById('saveBtn').textContent = 'Save changes';
  document.getElementById('cancelEdit').style.display = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteProduct(id, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    await adminApi('/api/products/' + id, { method: 'DELETE' });
    showMsg(msg, `Product #${id} deleted (Delete).`);
    loadTable();
  } catch (e) { showMsg(msg, e.message, false); }
}

form.onsubmit = async (ev) => {
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const body = {
    name: d.name, category: d.category, description: d.description, imageUrl: d.imageUrl,
    price: d.price === '' ? undefined : Number(d.price),
    stock: d.stock === '' ? undefined : Number(d.stock),
  };
  try {
    if (d.id) {
      const p = await adminApi('/api/products/' + d.id, { method: 'PUT', body });
      showMsg(msg, `Product #${p.id} "${p.name}" updated (Update).`);
    } else {
      const p = await adminApi('/api/products', { method: 'POST', body });
      showMsg(msg, `Product #${p.id} "${p.name}" created (Create).`);
    }
    resetForm();
    loadTable();
  } catch (e) { showMsg(msg, 'Validation error: ' + e.message, false); }
};
document.getElementById('cancelEdit').onclick = resetForm;

loadTable();
