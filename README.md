# Cuppy Cakes Manager — Front End

Cuppy Cakes Manager helps home-based bakers collect, organize, and track custom cake and cupcake orders in one place, instead of in scattered Instagram DMs and texts.

This folder is the **front end** (HTML5, CSS, JavaScript). The Node.js back end comes next. For now, data is saved in the browser with `localStorage`.

## How to open it

Double-click `index.html`. It opens in your browser. No install needed.

Demo baker account (created automatically the first time you open any page):

- Username: `demo`
- Password: `cupcakes123`

To reset the demo data: open DevTools → Application → Local Storage → clear it, then reload.

## Pages

| Page | Who uses it | What it does |
|---|---|---|
| `index.html` | Everyone | Home page explaining the product |
| `order.html` | Customers | Order form with a live price estimate. A baker's personal link is `order.html?baker=<username>` |
| `register.html` | Bakers | Create an account |
| `login.html` | Bakers | Log in |
| `dashboard.html` | Bakers (logged in) | See, filter, search, sort, edit, delete orders, and change their status |

## Files

| File | What it does |
|---|---|
| `css/styles.css` | All styling. Colours match the pitch deck. Responsive: on phones the dashboard table turns into cards |
| `js/pricing.js` | All prices and the `calculatePrice()` function. One source of truth for prices |
| `js/validation.js` | `validateOrder()`: the rules for a valid order (name, email, quantity range, pickup date, etc.) |
| `js/store.js` | **Temporary** data layer using `localStorage`. Every page reads and saves data only through this file |
| `js/order.js` | Order form: builds the options, live price estimate, validation, confirmation |
| `js/auth.js` | Login and register form validation |
| `js/dashboard.js` | Dashboard: status counts and filters, search, sort, status dropdown, edit dialog, delete |

## How the price estimate works

```
base     = unit price × quantity
extras   = base × (flavour % + decoration % + gluten-free %)
rush fee = $10 if pickup is within 3 days
total    = base + extras + rush fee
```

Example: 24 cupcakes × $3.00 = $72. Red velvet (+15%) = $10.80. Premium decoration (+50%) = $36. Rush = $10. Total = **$128.80**.

---

## Demo plan (15 minutes max)

**1. Pitch (2–3 min, no slides needed)**
- Problem: home bakers take custom orders through Instagram DMs, texts and WhatsApp. Pickup dates, flavours and design details get lost.
- Solution: one structured order form for customers, plus one dashboard for the baker.
- Stack: HTML5, CSS and JavaScript now. Node.js with JSON file storage next.

**2. Customer side (3 min)** — open `order.html?baker=demo`
1. Click **Submit** with the form empty to show the validation messages.
2. Fill it in. Show the **price updating live** as you change product, flavour, decoration, gluten-free, and a pickup date within 3 days (rush fee).
3. Show that the quantity rules change with the product (cupcakes 6–120, cakes 1–5).
4. Submit and show the confirmation with the order number.

**3. Baker side (4 min)** — `login.html`
1. Try a wrong password to show the error, then log in as `demo`.
2. The new order appears in the dashboard with status **New** and a "In 2 days" badge.
3. Change its status from the dropdown: New → Confirmed → Baking. Point out that the counts update.
4. Click a status card to filter. Search by a customer name. Change the sort.
5. **Edit** the order: change the quantity, show the price recalculating, and try an invalid quantity.
6. **Delete** an order.
7. Show **Copy link**: this is what the baker posts in their Instagram bio.
8. Shrink the browser window to show the responsive phone layout.

**4. Q&A (rest of the time)**

### Questions you might get, and answers

- **"Where is the data stored?"** In `localStorage` for this front-end milestone, all through `js/store.js`. When the Node.js server is added, only `store.js` changes: it will call the server with `fetch()` (for example `POST /api/orders`), and the server will save to JSON files.
- **"Is the login secure?"** Not yet, and that's on purpose for this phase. Right now it's a front-end placeholder. The back end will hash passwords, use server sessions, and check on every request that a baker can only see their own orders.
- **"Can a customer fake the price?"** In the browser, yes. That's why `pricing.js` and `validation.js` are written so the Node.js server can reuse the exact same files to recalculate and re-validate every order on the server.
- **"How do you stop a customer from injecting HTML or scripts in the special requests box?"** The dashboard always inserts customer text with `textContent`, never `innerHTML`, so it shows as plain text.
- **"Why is the edit form allowed to keep past dates?"** So a baker can still edit old or completed orders. New customer orders must be at least 1 day away.

## Next milestone (back end)

- `server.js` with Express: serve these pages, and add API routes `POST /api/orders`, `GET/PUT/DELETE /api/orders/:id`, `POST /api/register`, `/api/login`, `/api/logout`
- Store users and orders in `data/users.json` and `data/orders.json`
- Hash passwords, use sessions, and protect `dashboard.html`
- Re-run `validateOrder()` and `calculatePrice()` on the server
- Rewrite `js/store.js` to use `fetch()`
