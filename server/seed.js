/*
 * seed.js — creates two demo bakers and sample orders so the site isn't empty.
 *   demo / cupcakes123          → "Cuppy Cakes" (5 orders)
 *   sweetcrumbs / sweetcrumbs123 → "Sweet Crumbs by Maya" (2 orders)
 * Runs automatically the first time the server starts.
 * "npm run reset" deletes all data and creates fresh demo data (dates relative to today).
 */
const fs = require('fs');
const crypto = require('crypto');
const storage = require('./storage');
const { hashPassword } = require('./passwords');
const { calculatePrice } = require('../public/js/pricing');

function dateFromToday(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function makeId(existing) {
  let id;
  do {
    id = 'CCM-' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  } while (existing.has(id));
  existing.add(id);
  return id;
}

function seed() {
  const now = Date.now();
  const users = [
    { username: 'demo', bakeryName: 'Cuppy Cakes', passwordHash: hashPassword('cupcakes123'), createdAt: new Date(now).toISOString() },
    { username: 'sweetcrumbs', bakeryName: 'Sweet Crumbs by Maya', passwordHash: hashPassword('sweetcrumbs123'), createdAt: new Date(now).toISOString() },
  ];

  const samples = [
    ['demo', { customerName: 'Sarah Ahmed', customerEmail: 'sarah@example.com', customerPhone: '514-555-0142', product: 'cupcakes', quantity: 24, flavour: 'red-velvet', decoration: 'custom', glutenFree: false, pickupDate: dateFromToday(2), instructions: 'Baby shower — pastel pink and white swirls, little gold stars on top.', status: 'Confirmed' }],
    ['demo', { customerName: 'Marc Tremblay', customerEmail: 'marc.t@example.com', customerPhone: '', product: 'cake-8', quantity: 1, flavour: 'chocolate', decoration: 'premium', glutenFree: false, pickupDate: dateFromToday(6), instructions: 'Birthday cake for my son turning 7. Dinosaur theme, write "Happy 7th Birthday Leo!"', status: 'New' }],
    ['demo', { customerName: 'Priya Nair', customerEmail: 'priya.nair@example.com', customerPhone: '438-555-0199', product: 'mini-cupcakes', quantity: 48, flavour: 'lemon', decoration: 'simple', glutenFree: true, pickupDate: dateFromToday(1), instructions: 'Office party. Must be gluten-free please!', status: 'Baking' }],
    ['demo', { customerName: 'Olivia Chen', customerEmail: 'olivia.c@example.com', customerPhone: '', product: 'cupcakes', quantity: 12, flavour: 'salted-caramel', decoration: 'simple', glutenFree: false, pickupDate: dateFromToday(10), instructions: '', status: 'New' }],
    ['demo', { customerName: 'Daniel Roy', customerEmail: 'droy@example.com', customerPhone: '514-555-0110', product: 'cake-6', quantity: 1, flavour: 'vanilla', decoration: 'custom', glutenFree: false, pickupDate: dateFromToday(-2), instructions: 'Anniversary cake, white with red roses.', status: 'Completed' }],
    ['sweetcrumbs', { customerName: 'Emma Wilson', customerEmail: 'emma.w@example.com', customerPhone: '', product: 'cake-10', quantity: 1, flavour: 'lemon', decoration: 'premium', glutenFree: false, pickupDate: dateFromToday(5), instructions: 'Wedding shower, lavender flowers.', status: 'Confirmed' }],
    ['sweetcrumbs', { customerName: 'Noah Martin', customerEmail: 'noah.m@example.com', customerPhone: '', product: 'cupcakes', quantity: 36, flavour: 'chocolate', decoration: 'simple', glutenFree: false, pickupDate: dateFromToday(8), instructions: '', status: 'New' }],
  ];

  const ids = new Set();
  const orders = samples.map(([baker, s], i) => {
    const created = new Date(now - (samples.length - i) * 86400000).toISOString();
    return { ...s, id: makeId(ids), baker, estimatedPrice: calculatePrice(s).total, createdAt: created, updatedAt: created };
  });

  storage.saveUsers(users);
  storage.saveOrders(orders);
}

function seedIfEmpty() {
  if (!storage.hasData()) {
    seed();
    console.log('Created demo data (login: demo / cupcakes123).');
  }
}

module.exports = { seedIfEmpty, makeId };

// "npm run reset" runs this file directly.
if (require.main === module && process.argv.includes('--reset')) {
  fs.rmSync(storage.DATA_DIR, { recursive: true, force: true });
  seed();
  console.log('Data reset. Demo logins: demo / cupcakes123 and sweetcrumbs / sweetcrumbs123');
}
