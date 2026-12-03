/*
 * storage.js — saves users and orders as JSON files in the data/ folder.
 * Writes go to a temporary file first and are then renamed, so a crash
 * in the middle of saving can never leave a half-written file behind.
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

function readJson(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  try {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('expected a list');
    return data;
  } catch (err) {
    // Stop instead of overwriting the file, so no data is ever lost.
    throw new Error(`${file} is damaged (${err.message}). Fix it, or run "npm run reset" to start over.`);
  }
}

function writeJson(file, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = `${file}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, file);
}

module.exports = {
  DATA_DIR,
  hasData: () => fs.existsSync(USERS_FILE),
  getUsers: () => readJson(USERS_FILE),
  saveUsers: (users) => writeJson(USERS_FILE, users),
  getOrders: () => readJson(ORDERS_FILE),
  saveOrders: (orders) => writeJson(ORDERS_FILE, orders),
};
