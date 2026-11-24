/*
 * order.js — the customer order form (order.html)
 *
 * 1. Fills the dropdowns/radio buttons from the PRICING data (so prices live in one file).
 * 2. Recalculates the estimated price every time the customer changes something.
 * 3. Validates the form and shows friendly error messages next to each field.
 * 4. Saves the order and shows a confirmation.
 */
Store.seedDemoData();

const form = document.getElementById('order-form');
const P = Pricing.PRICING;

const fields = {
  baker: document.getElementById('baker'),
  product: document.getElementById('product'),
  quantity: document.getElementById('quantity'),
  flavour: document.getElementById('flavour'),
  pickupDate: document.getElementById('pickupDate'),
  glutenFree: document.getElementById('glutenFree'),
  instructions: document.getElementById('instructions'),
};

/* ---------- 1. Build the form options ---------- */

function addOption(select, value, text) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = text;
  select.appendChild(option);
}

// Bakery dropdown. A baker's personal link looks like order.html?baker=demo
const bakers = Store.getBakers();
const requestedBaker = new URLSearchParams(window.location.search).get('baker');
addOption(fields.baker, '', 'Choose a bakery…');
bakers.forEach((b) => addOption(fields.baker, b.username, b.bakeryName));
if (requestedBaker && Store.findBaker(requestedBaker)) {
  fields.baker.value = requestedBaker.toLowerCase();
  document.getElementById('order-subtitle').textContent =
    `Ordering from ${Store.findBaker(requestedBaker).bakeryName}. Tell us what you'd like and we'll get back to you to confirm.`;
}

Object.entries(P.products).forEach(([key, p]) => {
  const unit = p.unitPrice < 10 ? `$${p.unitPrice.toFixed(2)} each` : `$${p.unitPrice}`;
  addOption(fields.product, key, `${p.label} — ${unit}`);
});

Object.entries(P.flavours).forEach(([key, f]) => {
  addOption(fields.flavour, key, f.extra ? `${f.label} (+${f.extra * 100}%)` : f.label);
});

const decorationBox = document.getElementById('decoration-options');
Object.entries(P.decorations).forEach(([key, d], i) => {
  const label = document.createElement('label');
  label.className = 'radio-option';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'decoration';
  input.value = key;
  if (i === 0) input.checked = true;
  const text = document.createElement('span');
  text.textContent = d.extra ? `${d.label} — +${d.extra * 100}%` : `${d.label} — included`;
  label.append(input, text);
  decorationBox.appendChild(label);
});

// Pickup date: can't pick a date in the past.
fields.pickupDate.min = Store.dateFromToday(P.minLeadDays);
document.getElementById('pickup-hint').textContent =
  `Orders within ${P.rushDays} days have a $${P.rushFee} rush fee.`;

/* ---------- 2. Live price estimate ---------- */

function readForm() {
  const checkedDecoration = form.querySelector('input[name="decoration"]:checked');
  return {
    baker: fields.baker.value,
    customerName: form.customerName.value.trim(),
    customerEmail: form.customerEmail.value.trim(),
    customerPhone: form.customerPhone.value.trim(),
    product: fields.product.value,
    quantity: fields.quantity.value === '' ? '' : Number(fields.quantity.value),
    flavour: fields.flavour.value,
    decoration: checkedDecoration ? checkedDecoration.value : '',
    glutenFree: fields.glutenFree.checked,
    pickupDate: fields.pickupDate.value,
    instructions: fields.instructions.value.trim(),
  };
}

function formatMoney(n) {
  return '$' + n.toFixed(2);
}

function updatePrice() {
  const list = document.getElementById('price-lines');
  const totalEl = document.getElementById('price-total');
  list.innerHTML = '';

  const estimate = Pricing.calculatePrice(readForm());
  if (!estimate) {
    const li = document.createElement('li');
    li.textContent = 'Choose a product and quantity to see your estimate.';
    list.appendChild(li);
    totalEl.textContent = '$0.00';
    return;
  }

  estimate.lines.forEach((line) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = line.label;
    const amount = document.createElement('span');
    amount.textContent = formatMoney(line.amount);
    li.append(label, amount);
    list.appendChild(li);
  });
  totalEl.textContent = formatMoney(estimate.total);
}

// When the product changes, update the allowed quantity range.
fields.product.addEventListener('change', () => {
  const p = P.products[fields.product.value];
  const hint = document.getElementById('quantity-hint');
  if (p) {
    fields.quantity.min = p.min;
    fields.quantity.max = p.max;
    hint.textContent = `Between ${p.min} and ${p.max}.`;
    const q = Number(fields.quantity.value);
    if (!fields.quantity.value || q < p.min) fields.quantity.value = p.min;
    if (q > p.max) fields.quantity.value = p.max;
  } else {
    hint.textContent = 'Choose a product first.';
  }
});

// Any change anywhere in the form -> recalculate the price.
form.addEventListener('input', updatePrice);
form.addEventListener('change', updatePrice);

fields.instructions.addEventListener('input', () => {
  document.getElementById('char-count').textContent = fields.instructions.value.length;
});

/* ---------- 3. Validation ---------- */

function showErrors(errors) {
  form.querySelectorAll('[data-error-for]').forEach((p) => {
    const name = p.dataset.errorFor;
    p.textContent = errors[name] || '';
    p.closest('.field').classList.toggle('invalid', Boolean(errors[name]));
  });
}

// Re-check a single field when the user leaves it, so errors clear as they fix them.
form.addEventListener('focusout', (event) => {
  const name = event.target.name;
  if (!name) return;
  const errorEl = form.querySelector(`[data-error-for="${name}"]`);
  if (!errorEl || !errorEl.textContent) return; // only re-check fields already showing an error
  const errors = collectErrors(readForm());
  errorEl.textContent = errors[name] || '';
  errorEl.closest('.field').classList.toggle('invalid', Boolean(errors[name]));
});

function collectErrors(data) {
  const errors = Validation.validateOrder(data);
  if (!data.baker || !Store.findBaker(data.baker)) errors.baker = 'Please choose a bakery.';
  return errors;
}

/* ---------- 4. Submit ---------- */

form.addEventListener('submit', (event) => {
  event.preventDefault(); // stop the browser from reloading the page

  const data = readForm();
  const errors = collectErrors(data);
  showErrors(errors);

  const errorBox = document.getElementById('form-error');
  if (Object.keys(errors).length > 0) {
    errorBox.textContent = 'Please fix the highlighted fields and try again.';
    errorBox.hidden = false;
    const firstInvalid = form.querySelector('.field.invalid input, .field.invalid select, .field.invalid textarea');
    if (firstInvalid) firstInvalid.focus();
    return;
  }
  errorBox.hidden = true;

  const estimate = Pricing.calculatePrice(data);
  const saved = Store.addOrder({ ...data, estimatedPrice: estimate.total });
  showConfirmation(saved);
});

function showConfirmation(order) {
  document.getElementById('order-section').hidden = true;
  document.getElementById('confirmation-section').hidden = false;
  document.getElementById('confirm-id').textContent = order.id;

  const rows = [
    ['Bakery', Store.findBaker(order.baker).bakeryName],
    ['Product', `${order.quantity} × ${P.products[order.product].label}`],
    ['Flavour', P.flavours[order.flavour].label],
    ['Decoration', P.decorations[order.decoration].label.split(' (')[0]],
    ['Gluten-free', order.glutenFree ? 'Yes' : 'No'],
    ['Pickup date', order.pickupDate],
    ['Estimated price', formatMoney(order.estimatedPrice)],
  ];
  const dl = document.getElementById('confirm-summary');
  rows.forEach(([term, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  });
  window.scrollTo(0, 0);
}

updatePrice();
