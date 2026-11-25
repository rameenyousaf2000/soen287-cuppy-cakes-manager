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

## Next milestone (back end)

- `server.js` with Express: serve these pages, and add API routes `POST /api/orders`, `GET/PUT/DELETE /api/orders/:id`, `POST /api/register`, `/api/login`, `/api/logout`
- Store users and orders in `data/users.json` and `data/orders.json`
- Hash passwords, use sessions, and protect `dashboard.html`
- Re-run `validateOrder()` and `calculatePrice()` on the server
- Rewrite `js/store.js` to use `fetch()`
