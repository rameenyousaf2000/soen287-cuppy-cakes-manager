/*
 * store.js — talks to the server's API with fetch().
 * All pages read and save data only through these functions.
 * Every function returns { ok: true, ...data } or { ok: false, status, error, errors }.
 */
const Store = (function () {
  const STATUSES = ['New', 'Confirmed', 'Baking', 'Ready', 'Completed'];

  // Returns a "YYYY-MM-DD" string for today + n days (used for the date picker limit).
  function dateFromToday(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const pad = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  // Sends one request to the server and turns the answer into a simple object.
  async function request(method, url, body) {
    const options = {
      method,
      headers: { 'X-Requested-With': 'fetch' }, // tells the server this came from our own page
      credentials: 'same-origin',               // send the login cookie
    };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(url, options);
    } catch (err) {
      return { ok: false, status: 0, error: 'Could not reach the server. Check that it is running and try again.', errors: {} };
    }

    let data = {};
    try {
      data = await response.json();
    } catch (err) {
      data = {};
    }

    if (!response.ok) {
      return { ok: false, status: response.status, error: data.error || 'Something went wrong. Please try again.', errors: data.errors || {} };
    }
    return { ok: true, status: response.status, ...data };
  }

  return {
    STATUSES,
    dateFromToday,
    getBakers: () => request('GET', '/api/bakers'),
    registerBaker: (account) => request('POST', '/api/register', account),
    login: (username, password) => request('POST', '/api/login', { username, password }),
    logout: () => request('POST', '/api/logout'),
    currentBaker: () => request('GET', '/api/me'),
    getOrders: () => request('GET', '/api/orders'),
    addOrder: (order) => request('POST', '/api/orders', order),
    updateOrder: (id, changes) => request('PATCH', `/api/orders/${encodeURIComponent(id)}`, changes),
    deleteOrder: (id) => request('DELETE', `/api/orders/${encodeURIComponent(id)}`),
  };
})();
