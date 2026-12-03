/*
 * passwords.js — passwords are never stored. We store a salted scrypt hash instead.
 * scrypt is built into Node.js and is designed to be slow, which makes guessing hard.
 */
const crypto = require('crypto');

const KEY_LENGTH = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex'); // different for every user
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, KEY_LENGTH);
  // timingSafeEqual takes the same time whether the first or last byte differs.
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// Used when the username doesn't exist, so a wrong username takes as long as a wrong password.
const DUMMY_HASH = hashPassword('not-a-real-password');

module.exports = { hashPassword, verifyPassword, DUMMY_HASH };
