/*
 * server.js — the Cuppy Cakes Manager back end (Node.js + Express).
 *
 * It serves the pages in public/ and provides a JSON API:
 *   GET    /api/bakers        list of bakeries (public, for the order form)
 *   POST   /api/orders        a customer submits an order (public)
 *   POST   /api/register      create a baker account
 *   POST   /api/login         log in
 *   POST   /api/logout        log out
 *   GET    /api/me            who is logged in
 *   GET    /api/orders        the logged-in baker's orders
 *   PATCH  /api/orders/:id    change an order (status or full edit)
 *   DELETE /api/orders/:id    delete an order
 *
 * Start it with:  npm start   then open http://localhost:3000
 */
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const storage = require('./server/storage');
const { hashPassword, verifyPassword, DUMMY_HASH } = require('./server/passwords');
const { seedIfEmpty, makeId } = require('./server/seed');
// The same files the browser uses, so prices and rules can never disagree.
const { calculatePrice } = require('./public/js/pricing');
const { validateOrder } = require('./public/js/validation');

const PORT = Number(process.env.PORT) || 3000;
const STATUSES = ['New', 'Confirmed', 'Baking', 'Ready', 'Completed'];
const TEXT_FIELDS = ['customerName', 'customerEmail', 'customerPhone', 'product', 'flavour', 'decoration', 'pickupDate', 'instructions'];
const USERNAME_PATTERN = /^[a-z0-9_-]{3,20}$/;

seedIfEmpty();
const app = express();
app.disable('x-powered-by');

/* ---------- Security settings for every response ---------- */
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    // Only load scripts, styles and images from this site (blocks injected scripts).
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  });
  next();
});

app.use(express.json({ limit: '10kb' })); // read JSON bodies, refuse huge ones

app.use(session({
  name: 'ccm.sid',
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                 // JavaScript in the page can't read the cookie
    sameSite: 'lax',                // not sent with requests from other sites
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000,     // 8 hours
  },
}));

/* ---------- API protections ---------- */
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // Changes must come from our own pages (they send this header). Other websites
  // can't add it, so this blocks cross-site request forgery (CSRF).
  if (req.method !== 'GET' && req.get('X-Requested-With') !== 'fetch') {
    return res.status(403).json({ error: 'Request blocked.' });
  }
  next();
});

/* ---------- Helpers ---------- */

function bodyOf(req) {
  const b = req.body;
  return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
}

function publicBaker(user) {
  return { username: user.username, bakeryName: user.bakeryName };
}

function findUser(username) {
  return storage.getUsers().find((u) => u.username === username) || null;
}

// Keeps only the order fields we expect, as the right types. Returns null if a field is an object or list.
function cleanOrderInput(body) {
  const data = {};
  for (const field of [...TEXT_FIELDS, 'quantity', 'glutenFree']) {
    if (body[field] !== null && typeof body[field] === 'object') return null;
  }
  for (const field of TEXT_FIELDS) {
    data[field] = body[field] === undefined || body[field] === null ? '' : String(body[field]).trim();
  }
  data.quantity = body.quantity === undefined || body.quantity === '' ? '' : Number(body.quantity);
  data.glutenFree = body.glutenFree === true || body.glutenFree === 'true';
  return data;
}

function sendErrors(res, errors) {
  return res.status(400).json({ error: 'Please fix the highlighted fields and try again.', errors });
}

function requireLogin(req, res, next) {
  const user = req.session.baker ? findUser(req.session.baker) : null;
  if (!user) return res.status(401).json({ error: 'Please log in.' });
  req.user = user;
  next();
}

// Logs the baker in with a brand-new session id (prevents session fixation).
function startSession(req, res, user, status) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Could not log you in. Please try again.' });
    req.session.baker = user.username;
    res.status(status).json({ baker: publicBaker(user) });
  });
}

/* ---------- Login rate limit: 5 wrong tries per username per 15 minutes ---------- */
const failedLogins = new Map();
const LOCK_WINDOW = 15 * 60 * 1000;
const MAX_FAILURES = 5;

function isLocked(key) {
  const entry = failedLogins.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > LOCK_WINDOW) {
    failedLogins.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key) {
  const entry = failedLogins.get(key);
  if (!entry || Date.now() - entry.first > LOCK_WINDOW) failedLogins.set(key, { count: 1, first: Date.now() });
  else entry.count += 1;
}

/* ---------- Public routes ---------- */

app.get('/api/bakers', (req, res) => {
  const bakers = storage.getUsers().map(publicBaker).sort((a, b) => a.bakeryName.localeCompare(b.bakeryName));
  res.json({ bakers });
});

app.post('/api/orders', (req, res) => {
  const body = bodyOf(req);
  const data = cleanOrderInput(body);
  if (!data) return res.status(400).json({ error: 'Invalid order.' });

  const errors = validateOrder(data);
  const bakerName = String(body.baker || '').trim().toLowerCase();
  if (!findUser(bakerName)) errors.baker = 'Please choose a bakery.';
  if (Object.keys(errors).length) return sendErrors(res, errors);

  const orders = storage.getOrders();
  const now = new Date().toISOString();
  const order = {
    id: makeId(new Set(orders.map((o) => o.id))),
    baker: bakerName,
    ...data,
    status: 'New',
    estimatedPrice: calculatePrice(data).total, // always calculated here, never trusted from the browser
    createdAt: now,
    updatedAt: now,
  };
  orders.push(order);
  storage.saveOrders(orders);
  res.status(201).json({ order });
});

/* ---------- Accounts ---------- */

app.post('/api/register', (req, res) => {
  const body = bodyOf(req);
  const bakeryName = String(body.bakeryName || '').trim();
  const username = String(body.username || '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  const errors = {};
  if (bakeryName.length < 2 || bakeryName.length > 60) errors.bakeryName = 'Bakery name must be 2–60 characters.';
  if (!USERNAME_PATTERN.test(username)) errors.username = 'Use 3–20 lowercase letters, numbers, - or _.';
  else if (findUser(username)) errors.username = 'That username is already taken.';
  if (password.length < 8 || password.length > 200 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'Use at least 8 characters with a letter and a number.';
  }
  if (Object.keys(errors).length) return sendErrors(res, errors);

  const users = storage.getUsers();
  const user = { username, bakeryName, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
  users.push(user);
  storage.saveUsers(users);
  startSession(req, res, user, 201);
});

app.post('/api/login', (req, res) => {
  const body = bodyOf(req);
  const username = String(body.username || '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) return res.status(400).json({ error: 'Please enter your username and password.' });

  const key = `${req.ip}|${username}`;
  if (isLocked(key)) {
    return res.status(429).json({ error: 'Too many failed attempts. Please wait 15 minutes and try again.' });
  }

  const user = findUser(username);
  const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH) && Boolean(user);
  if (!ok) {
    recordFailure(key);
    return res.status(401).json({ error: 'Incorrect username or password.' }); // same message either way
  }
  failedLogins.delete(key);
  startSession(req, res, user, 200);
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('ccm.sid');
    res.json({ ok: true });
  });
});

// Who is logged in? Answers { baker: null } when nobody is (not an error).
app.get('/api/me', (req, res) => {
  const user = req.session.baker ? findUser(req.session.baker) : null;
  res.json({ baker: user ? publicBaker(user) : null });
});

/* ---------- The baker's orders (login required) ---------- */

app.get('/api/orders', requireLogin, (req, res) => {
  const orders = storage.getOrders().filter((o) => o.baker === req.user.username);
  res.json({ orders });
});

app.patch('/api/orders/:id', requireLogin, (req, res) => {
  const body = bodyOf(req);
  const orders = storage.getOrders();
  // Only finds the order if it belongs to the logged-in baker.
  const index = orders.findIndex((o) => o.id === req.params.id && o.baker === req.user.username);
  if (index === -1) return res.status(404).json({ error: 'Order not found.' });

  const now = new Date().toISOString();
  const keys = Object.keys(body);

  if (keys.length === 1 && keys[0] === 'status') {
    // Quick status change from the dashboard dropdown.
    if (!STATUSES.includes(body.status)) return sendErrors(res, { status: 'Please choose a valid status.' });
    orders[index] = { ...orders[index], status: body.status, updatedAt: now };
  } else {
    // Full edit from the edit pop-up.
    const data = cleanOrderInput(body);
    if (!data) return res.status(400).json({ error: 'Invalid order.' });
    const errors = validateOrder(data, { allowPastDates: true });
    if (!STATUSES.includes(body.status)) errors.status = 'Please choose a valid status.';
    if (Object.keys(errors).length) return sendErrors(res, errors);
    orders[index] = { ...orders[index], ...data, status: body.status, estimatedPrice: calculatePrice(data).total, updatedAt: now };
  }

  storage.saveOrders(orders);
  res.json({ order: orders[index] });
});

app.delete('/api/orders/:id', requireLogin, (req, res) => {
  const orders = storage.getOrders();
  const index = orders.findIndex((o) => o.id === req.params.id && o.baker === req.user.username);
  if (index === -1) return res.status(404).json({ error: 'Order not found.' });
  orders.splice(index, 1);
  storage.saveOrders(orders);
  res.json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

/* ---------- Pages ---------- */

// The dashboard page is only sent to logged-in bakers.
app.get(['/dashboard', '/dashboard.html'], (req, res, next) => {
  if (!req.session.baker || !findUser(req.session.baker)) return res.redirect('/login.html');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

/* ---------- Errors ---------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That request is too large.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Cuppy Cakes Manager is running at http://localhost:${PORT}`);
  });
}

module.exports = app;
