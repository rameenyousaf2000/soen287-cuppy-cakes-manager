/*
 * dashboard.js — baker dashboard: filters, search, sort, status changes, edit, delete.
 * Orders come from the server, which only ever sends the logged-in baker's own orders.
 * Customer text is always added with textContent (not innerHTML) to prevent XSS.
 */
const P = Pricing.PRICING;
const state = { status: 'All', search: '', sort: 'pickup-asc' };
let baker = null;  // the logged-in baker
let orders = [];   // this baker's orders, as last loaded from the server

/* ---------- Messages ---------- */

let flashTimer;
function flash(message, type) {
  const box = document.getElementById('flash');
  box.textContent = message;
  box.className = type === 'error' ? 'alert alert-error' : 'alert alert-success';
  box.hidden = false;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { box.hidden = true; }, type === 'error' ? 6000 : 3500);
}

// If the session ran out (e.g. the server restarted), go back to the login page.
function handleFailure(result) {
  if (result.status === 401) {
    window.location.href = 'login.html';
    return;
  }
  flash(result.error, 'error');
}

/* ---------- Helpers ---------- */

function money(n) {
  return '$' + Number(n || 0).toFixed(2);
}

function formatDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

// Small helper to create an element with optional class and text.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function productSummary(order) {
  const product = Pricing.lookup(P.products, order.product);
  const flavour = Pricing.lookup(P.flavours, order.flavour);
  return `${order.quantity} × ${product ? product.label : order.product}, ${flavour ? flavour.label : order.flavour}`;
}

// Returns a badge for orders that need attention soon, or null.
function dueBadge(order) {
  if (order.status === 'Completed') return null;
  const days = Pricing.daysUntil(order.pickupDate);
  if (days < 0) return el('span', 'badge badge-overdue', 'Overdue');
  if (days === 0) return el('span', 'badge badge-today', 'Today');
  if (days <= P.rushDays) return el('span', 'badge badge-soon', days === 1 ? 'Tomorrow' : `In ${days} days`);
  return null;
}

/* ---------- Status filter buttons ---------- */

function renderFilters() {
  const box = document.getElementById('status-filters');
  box.innerHTML = '';
  ['All', ...Store.STATUSES].forEach((status) => {
    const count = status === 'All' ? orders.length : orders.filter((o) => o.status === status).length;
    const button = el('button', 'status-filter');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(state.status === status));
    button.setAttribute('aria-label', `Show ${status === 'All' ? 'all' : status} orders (${count})`);
    button.append(el('span', 'count', String(count)), el('span', 'name', status));
    button.addEventListener('click', () => {
      state.status = status;
      render();
    });
    box.appendChild(button);
  });
}

/* ---------- Orders table ---------- */

function visibleOrders() {
  const search = state.search.toLowerCase();
  const filtered = orders.filter((o) => {
    if (state.status !== 'All' && o.status !== state.status) return false;
    if (!search) return true;
    return [o.customerName, o.customerEmail, o.id].some((v) => String(v).toLowerCase().includes(search));
  });

  const sorters = {
    'pickup-asc': (a, b) => a.pickupDate.localeCompare(b.pickupDate),
    'pickup-desc': (a, b) => b.pickupDate.localeCompare(a.pickupDate),
    'created-desc': (a, b) => b.createdAt.localeCompare(a.createdAt),
    'price-desc': (a, b) => b.estimatedPrice - a.estimatedPrice,
  };
  // Completed orders always go to the bottom so active work stays on top.
  return filtered.sort((a, b) => {
    const aDone = a.status === 'Completed' ? 1 : 0;
    const bDone = b.status === 'Completed' ? 1 : 0;
    return aDone - bDone || sorters[state.sort](a, b);
  });
}

function renderRow(order) {
  const tr = document.createElement('tr');

  // Customer
  const customer = el('td');
  customer.dataset.label = 'Customer';
  customer.append(el('strong', '', order.customerName), el('span', 'sub', order.customerEmail));
  if (order.customerPhone) customer.append(el('span', 'sub', order.customerPhone));

  // Order details
  const details = el('td');
  details.dataset.label = 'Order';
  details.append(el('span', '', productSummary(order)));
  const decoration = Pricing.lookup(P.decorations, order.decoration);
  const extras = [decoration ? decoration.label.split(' (')[0] + ' decoration' : ''];
  if (order.glutenFree) extras.push('Gluten-free');
  details.append(el('span', 'sub', extras.filter(Boolean).join(' · ')));
  if (order.instructions) details.append(el('span', 'sub', `“${order.instructions}”`));
  details.append(el('span', 'sub', order.id));

  // Pickup
  const pickup = el('td');
  pickup.dataset.label = 'Pickup';
  pickup.append(el('span', '', formatDate(order.pickupDate)));
  const badge = dueBadge(order);
  if (badge) {
    pickup.append(document.createElement('br'), badge);
  }

  // Price
  const price = el('td', '', money(order.estimatedPrice));
  price.dataset.label = 'Estimate';

  // Status dropdown — changing it saves immediately
  const statusCell = el('td');
  statusCell.dataset.label = 'Status';
  const select = el('select', 'status-select');
  select.setAttribute('aria-label', `Status for ${order.customerName}`);
  Store.STATUSES.forEach((s) => {
    const option = el('option', '', s);
    option.value = s;
    select.appendChild(option);
  });
  select.value = order.status;
  select.dataset.status = order.status;
  select.addEventListener('change', async () => {
    select.disabled = true;
    const result = await Store.updateOrder(order.id, { status: select.value });
    if (!result.ok) {
      handleFailure(result);
      render(); // put the dropdown back to the status that is really saved
      return;
    }
    flash(`${order.customerName}'s order is now "${result.order.status}".`);
    await refresh();
  });
  statusCell.appendChild(select);

  // Actions
  const actions = el('td');
  actions.dataset.label = 'Actions';
  const wrap = el('div', 'actions');
  const editBtn = el('button', 'btn btn-secondary btn-small', 'Edit');
  editBtn.type = 'button';
  editBtn.setAttribute('aria-label', `Edit ${order.customerName}'s order`);
  editBtn.addEventListener('click', () => openEditor(order));
  const deleteBtn = el('button', 'btn btn-danger btn-small', 'Delete');
  deleteBtn.type = 'button';
  deleteBtn.setAttribute('aria-label', `Delete ${order.customerName}'s order`);
  deleteBtn.addEventListener('click', async () => {
    if (!confirm(`Delete order ${order.id} for ${order.customerName}? This can't be undone.`)) return;
    deleteBtn.disabled = true;
    const result = await Store.deleteOrder(order.id);
    if (!result.ok) {
      handleFailure(result);
      render(); // re-enable the button
      return;
    }
    flash('Order deleted.');
    await refresh();
  });
  wrap.append(editBtn, deleteBtn);
  actions.appendChild(wrap);

  tr.append(customer, details, pickup, price, statusCell, actions);
  return tr;
}

// Draws the whole dashboard from the orders we have.
function render() {
  renderFilters();

  const rows = visibleOrders();
  const body = document.getElementById('orders-body');
  body.innerHTML = '';
  rows.forEach((order) => body.appendChild(renderRow(order)));

  const empty = document.getElementById('empty-state');
  const table = document.querySelector('.orders-table');
  if (rows.length === 0) {
    empty.textContent = orders.length === 0
      ? 'No orders yet. Share your order link with customers to get started! 🧁'
      : 'No orders match this filter.';
    empty.hidden = false;
    table.hidden = true;
  } else {
    empty.hidden = true;
    table.hidden = false;
  }
}

// Loads the latest orders from the server, then redraws.
async function refresh() {
  const result = await Store.getOrders();
  if (!result.ok) {
    handleFailure(result);
    return;
  }
  orders = result.orders;
  render();
}

document.getElementById('search').addEventListener('input', (e) => {
  state.search = e.target.value.trim();
  render();
});

document.getElementById('sort').addEventListener('change', (e) => {
  state.sort = e.target.value;
  render();
});

/* ---------- Edit dialog ---------- */

const dialog = document.getElementById('edit-dialog');
const editForm = document.getElementById('edit-form');
const saveButton = editForm.querySelector('button[type="submit"]');
let editingId = null;

function fillSelect(select, entries) {
  entries.forEach(([value, text]) => {
    const option = el('option', '', text);
    option.value = value;
    select.appendChild(option);
  });
}
fillSelect(editForm.product, Object.entries(P.products).map(([k, p]) => [k, p.label]));
fillSelect(editForm.flavour, Object.entries(P.flavours).map(([k, f]) => [k, f.label]));
fillSelect(editForm.decoration, Object.entries(P.decorations).map(([k, d]) => [k, d.label.split(' (')[0]]));
fillSelect(editForm.status, Store.STATUSES.map((s) => [s, s]));

function readEditForm() {
  return {
    customerName: editForm.customerName.value.trim(),
    customerEmail: editForm.customerEmail.value.trim(),
    customerPhone: editForm.customerPhone.value.trim(),
    product: editForm.product.value,
    quantity: editForm.quantity.value === '' ? '' : Number(editForm.quantity.value),
    flavour: editForm.flavour.value,
    decoration: editForm.decoration.value,
    glutenFree: editForm.glutenFree.checked,
    pickupDate: editForm.pickupDate.value,
    status: editForm.status.value,
    instructions: editForm.instructions.value.trim(),
  };
}

function updateEditPrice() {
  const estimate = Pricing.calculatePrice(readEditForm());
  document.getElementById('edit-price').textContent = estimate ? money(estimate.total) : '—';
}

function showEditErrors(errors) {
  editForm.querySelectorAll('[data-error-for]').forEach((p) => {
    const name = p.dataset.errorFor;
    p.textContent = errors[name] || '';
    p.closest('.field').classList.toggle('invalid', Boolean(errors[name]));
  });
}

function openEditor(order) {
  editingId = order.id;
  document.getElementById('edit-title').textContent = `Edit order ${order.id}`;
  document.getElementById('edit-meta').textContent =
    `Received ${new Date(order.createdAt).toLocaleString()} · Last updated ${new Date(order.updatedAt).toLocaleString()}`;

  ['customerName', 'customerEmail', 'customerPhone', 'product', 'quantity', 'flavour', 'decoration', 'pickupDate', 'status', 'instructions']
    .forEach((name) => { editForm[name].value = order[name] ?? ''; });
  editForm.glutenFree.checked = Boolean(order.glutenFree);

  showEditErrors({});
  updateEditPrice();
  dialog.showModal();
}

editForm.addEventListener('input', updateEditPrice);
editForm.addEventListener('change', updateEditPrice);
document.getElementById('edit-cancel').addEventListener('click', () => dialog.close());

editForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saveButton.disabled) return;
  const data = readEditForm();
  // Bakers may keep a past pickup date (e.g. editing an old completed order).
  const errors = Validation.validateOrder(data, { allowPastDates: true });
  showEditErrors(errors);
  if (Object.keys(errors).length) return;

  saveButton.disabled = true;
  const result = await Store.updateOrder(editingId, data);
  saveButton.disabled = false;
  if (!result.ok) {
    showEditErrors(result.errors);
    if (!Object.keys(result.errors).length) {
      dialog.close();
      handleFailure(result);
    }
    return;
  }
  dialog.close();
  flash('Order updated.');
  await refresh();
});

// Copies text to the clipboard. Tries the modern way first, then an older way
// that still works in browsers that block clipboard access.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    const helper = el('textarea', 'copy-helper');
    helper.value = text;
    helper.setAttribute('readonly', '');
    document.body.appendChild(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (e) {
      copied = false;
    }
    helper.remove();
    return copied;
  }
}

/* ---------- Start ---------- */

async function init() {
  const me = await Store.currentBaker();
  if (!me.ok || !me.baker) {
    // Not logged in -> back to the login page.
    window.location.href = 'login.html';
    return;
  }
  baker = me.baker;

  document.getElementById('welcome').textContent = `${baker.bakeryName} — orders`;

  const shareUrl = new URL(`order.html?baker=${encodeURIComponent(baker.username)}`, window.location.href).href;
  document.getElementById('share-url').textContent = shareUrl;
  document.getElementById('open-link').href = shareUrl;
  document.getElementById('copy-link').addEventListener('click', async () => {
    if (await copyText(shareUrl)) {
      flash('Link copied — paste it in your Instagram bio or send it to customers.');
    } else {
      flash('Copy failed — select the link and copy it manually.', 'error');
    }
  });

  await refresh();
}

document.getElementById('logout-btn').addEventListener('click', async () => {
  await Store.logout();
  window.location.href = 'login.html';
});

init();
