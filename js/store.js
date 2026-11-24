/*
 * store.js — TEMPORARY data layer for the front-end phase.
 *
 * Right now there is no server, so orders and baker accounts are saved in the browser's
 * localStorage. Every page talks to data ONLY through the functions in this file.
 *
 * When the Node.js back end is built, these functions will be rewritten to call the
 * server with fetch() (e.g. Store.addOrder -> POST /api/orders) and the pages using them
 * will not need to change.
 *
 * NOTE: this is NOT secure (anyone can open DevTools and read localStorage). Real login,
 * password hashing, and "each baker only sees their own orders" happen on the server later.
 */
const Store = (function () {
  const ORDERS_KEY = 'ccm-orders';
  const BAKERS_KEY = 'ccm-bakers';
  const SESSION_KEY = 'ccm-current-baker';

  const STATUSES = ['New', 'Confirmed', 'Baking', 'Ready', 'Completed'];

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function makeId() {
    // short, readable order number like "CCM-7K2Q9"
    return 'CCM-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  }

  // Returns a "YYYY-MM-DD" string for today + n days (used for demo data and date limits).
  function dateFromToday(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /* ---------------- Bakers (accounts) ---------------- */

  function getBakers() {
    return read(BAKERS_KEY, []);
  }

  function findBaker(username) {
    return getBakers().find((b) => b.username === String(username).toLowerCase()) || null;
  }

  function registerBaker({ bakeryName, username, password }) {
    const bakers = getBakers();
    const clean = String(username).trim().toLowerCase();
    if (bakers.some((b) => b.username === clean)) {
      return { ok: false, error: 'That username is already taken.' };
    }
    // Placeholder only: the real server will store a HASHED password, never plain text.
    bakers.push({ username: clean, bakeryName: bakeryName.trim(), password, createdAt: new Date().toISOString() });
    write(BAKERS_KEY, bakers);
    sessionStorage.setItem(SESSION_KEY, clean);
    return { ok: true };
  }

  function login(username, password) {
    const baker = findBaker(username);
    if (!baker || baker.password !== password) {
      // same message for both cases so we don't reveal which usernames exist
      return { ok: false, error: 'Incorrect username or password.' };
    }
    sessionStorage.setItem(SESSION_KEY, baker.username);
    return { ok: true };
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function currentBaker() {
    const username = sessionStorage.getItem(SESSION_KEY);
    return username ? findBaker(username) : null;
  }

  /* ---------------- Orders ---------------- */

  function allOrders() {
    return read(ORDERS_KEY, []);
  }

  // Only the orders belonging to one baker.
  function getOrders(bakerUsername) {
    return allOrders().filter((o) => o.baker === bakerUsername);
  }

  function addOrder(order) {
    const orders = allOrders();
    const now = new Date().toISOString();
    const saved = { ...order, id: makeId(), status: 'New', createdAt: now, updatedAt: now };
    orders.push(saved);
    write(ORDERS_KEY, orders);
    return saved;
  }

  function updateOrder(bakerUsername, id, changes) {
    const orders = allOrders();
    const index = orders.findIndex((o) => o.id === id && o.baker === bakerUsername);
    if (index === -1) return null;
    orders[index] = { ...orders[index], ...changes, id, baker: bakerUsername, updatedAt: new Date().toISOString() };
    write(ORDERS_KEY, orders);
    return orders[index];
  }

  function deleteOrder(bakerUsername, id) {
    const orders = allOrders();
    const remaining = orders.filter((o) => !(o.id === id && o.baker === bakerUsername));
    write(ORDERS_KEY, remaining);
    return remaining.length !== orders.length;
  }

  /* ---------------- Demo data ---------------- */

  // Creates a demo baker + a few sample orders the first time the site is opened,
  // so the dashboard isn't empty during the demo. Login: demo / cupcakes123
  function seedDemoData() {
    if (findBaker('demo')) return;

    const bakers = getBakers();
    bakers.push({ username: 'demo', bakeryName: 'Cuppy Cakes', password: 'cupcakes123', createdAt: new Date().toISOString() });
    write(BAKERS_KEY, bakers);

    const samples = [
      { customerName: 'Sarah Ahmed', customerEmail: 'sarah@example.com', customerPhone: '514-555-0142', product: 'cupcakes', quantity: 24, flavour: 'red-velvet', decoration: 'custom', glutenFree: false, pickupDate: dateFromToday(2), instructions: 'Baby shower — pastel pink and white swirls, little gold stars on top.', status: 'Confirmed' },
      { customerName: 'Marc Tremblay', customerEmail: 'marc.t@example.com', customerPhone: '', product: 'cake-8', quantity: 1, flavour: 'chocolate', decoration: 'premium', glutenFree: false, pickupDate: dateFromToday(6), instructions: 'Birthday cake for my son turning 7. Dinosaur theme, write "Happy 7th Birthday Leo!"', status: 'New' },
      { customerName: 'Priya Nair', customerEmail: 'priya.nair@example.com', customerPhone: '438-555-0199', product: 'mini-cupcakes', quantity: 48, flavour: 'lemon', decoration: 'simple', glutenFree: true, pickupDate: dateFromToday(1), instructions: 'Office party. Must be gluten-free please!', status: 'Baking' },
      { customerName: 'Olivia Chen', customerEmail: 'olivia.c@example.com', customerPhone: '', product: 'cupcakes', quantity: 12, flavour: 'salted-caramel', decoration: 'simple', glutenFree: false, pickupDate: dateFromToday(10), instructions: '', status: 'New' },
      { customerName: 'Daniel Roy', customerEmail: 'droy@example.com', customerPhone: '514-555-0110', product: 'cake-6', quantity: 1, flavour: 'vanilla', decoration: 'custom', glutenFree: false, pickupDate: dateFromToday(-2), instructions: 'Anniversary cake, white with red roses.', status: 'Completed' },
    ];

    const orders = allOrders();
    samples.forEach((s, i) => {
      const created = new Date(Date.now() - (samples.length - i) * 86400000).toISOString();
      const estimate = Pricing.calculatePrice(s);
      orders.push({ ...s, baker: 'demo', id: makeId(), estimatedPrice: estimate ? estimate.total : 0, createdAt: created, updatedAt: created });
    });
    write(ORDERS_KEY, orders);
  }

  return {
    STATUSES,
    dateFromToday,
    getBakers,
    findBaker,
    registerBaker,
    login,
    logout,
    currentBaker,
    getOrders,
    addOrder,
    updateOrder,
    deleteOrder,
    seedDemoData,
  };
})();
