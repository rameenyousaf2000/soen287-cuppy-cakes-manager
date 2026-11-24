/*
 * dashboard.js — the baker's private dashboard (dashboard.html)
 *
 * - Only shows orders that belong to the logged-in baker.
 * - Status counts that double as filters, plus search and sort.
 * - Change an order's status right from the table.
 * - Edit an order in a pop-up dialog, or delete it.
 *
 * Security note: customer text is always inserted with textContent (never innerHTML),
 * so a customer can't inject HTML or scripts through the order form.
 */
Store.seedDemoData();

const baker = Store.currentBaker();
if (!baker) {
  // Not logged in -> back to the login page.
  window.location.href = 'login.html';
  throw new Error('Not logged in');
}

const P = Pricing.PRICING;
const state = { status: 'All', search: '', sort: 'pickup-asc' };

/* ---------- Header ---------- */

document.getElementById('welcome').textContent = `${baker.bakeryName} — orders`;

const shareUrl = new URL(`order.html?baker=${encodeURIComponent(baker.username)}`, window.location.href).href;
document.getElementById('share-url').textContent = shareUrl;
document.getElementById('open-link').href = shareUrl;
document.getElementById('copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrl);
    flash('Link copied — paste it in your Instagram bio or send it to customers.');
  } catch (err) {
    flash('Copy failed — select the link and copy it manually.');
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  Store.logout();
  window.location.href = 'login.html';
});

let flashTimer;
function flash(message) {
  const box = document.getElementById('flash');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { box.hidden = true; }, 3500);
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
  const product = P.products[order.product];
  const flavour = P.flavours[order.flavour];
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

function renderFilters(orders) {
  const box = document.getElementById('status-filters');
  box.innerHTML = '';
  ['All', ...Store.STATUSES].forEach((status) => {
    const count = status === 'All' ? orders.length : orders.filter((o) => o.status === status).length;
    const button = el('button', 'status-filter');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(state.status === status));
    button.append(el('span', 'count', String(count)), el('span', 'name', status));
    button.addEventListener('click', () => {
      state.status = status;
      render();
    });
    box.appendChild(button);
  });
}

/* ---------- Orders table ---------- */

function visibleOrders(orders) {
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
  const extras = [P.decorations[order.decoration] ? P.decorations[order.decoration].label.split(' (')[0] + ' decoration' : ''];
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
  select.addEventListener('change', () => {
    Store.updateOrder(baker.username, order.id, { status: select.value });
    flash(`${order.customerName}'s order is now "${select.value}".`);
    render();
  });
  statusCell.appendChild(select);

  // Actions
  const actions = el('td');
  actions.dataset.label = 'Actions';
  const wrap = el('div', 'actions');
  const editBtn = el('button', 'btn btn-secondary btn-small', 'Edit');
  editBtn.type = 'button';
  editBtn.addEventListener('click', () => openEditor(order));
  const deleteBtn = el('button', 'btn btn-danger btn-small', 'Delete');
  deleteBtn.type = 'button';
  deleteBtn.addEventListener('click', () => {
    if (confirm(`Delete order ${order.id} for ${order.customerName}? This can't be undone.`)) {
      Store.deleteOrder(baker.username, order.id);
      flash('Order deleted.');
      render();
    }
  });
  wrap.append(editBtn, deleteBtn);
  actions.appendChild(wrap);

  tr.append(customer, details, pickup, price, statusCell, actions);
  return tr;
}

function render() {
  const orders = Store.getOrders(baker.username);
  renderFilters(orders);

  const rows = visibleOrders(orders);
  const body = document.getElementById('orders-body');
  body.innerHTML = '';
  rows.forEach((order) => body.appendChild(renderRow(order)));

  const empty = document.getElementById('empty-state');
  const table = document.querySelector('.orders-table');
  if (rows.length === 0) {
    empty.textContent = orders.length === 0
      ? 'No orders yet. Share your order link with customers to get started!'
      : 'No orders match this filter.';
    empty.hidden = false;
    table.hidden = true;
  } else {
    empty.hidden = true;
    table.hidden = false;
  }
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

editForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = readEditForm();
  // Bakers may keep a past pickup date (e.g. editing an old completed order).
  const errors = Validation.validateOrder(data, { allowPastDates: true });
  showEditErrors(errors);
  if (Object.keys(errors).length) return;

  const estimate = Pricing.calculatePrice(data);
  Store.updateOrder(baker.username, editingId, { ...data, estimatedPrice: estimate.total });
  dialog.close();
  flash('Order updated.');
  render();
});

render();
