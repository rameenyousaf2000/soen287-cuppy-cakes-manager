# Cuppy Cakes Manager 🧁

A web app that helps home-based bakers collect, organize, and track custom cake and cupcake orders in one place, instead of in scattered Instagram DMs and text messages.

- **Customers** fill in one order form and see a live price estimate.
- **Bakers** create an account, log in, and manage their orders in a private dashboard (New → Confirmed → Baking → Ready → Completed).

SOEN 287 Web Programming project (Fall 2026).

## Team

| Member | Role |
|---|---|
| Rameen Yousaf | Individual project: design, front end, back end, testing |

## Tech stack

| Part | Technology |
|---|---|
| Front end | HTML5, CSS3 (responsive, no frameworks), vanilla JavaScript |
| Back end | Node.js + Express |
| Sessions | express-session (HttpOnly cookie) |
| Storage | JSON files in `data/` (no SQL database) |
| Passwords | Salted scrypt hashes (built into Node.js) |

## How to run it

1. Install **Node.js 18 or newer** from https://nodejs.org
2. In this folder, install the packages (only needed once):
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open **http://localhost:3000**

The first start creates demo data automatically. To start over with fresh demo data (dates are relative to today):
```bash
npm run reset
```

### Demo accounts

| Bakery | Username | Password |
|---|---|---|
| Cuppy Cakes | `demo` | `cupcakes123` |
| Sweet Crumbs by Maya | `sweetcrumbs` | `sweetcrumbs123` |

## Features

**Customer order form** (`order.html`)
- Choose bakery, product, quantity, flavour, decoration, gluten-free, pickup date and special requests
- Live price estimate with a line-by-line breakdown (premium flavours, decorations, gluten-free, rush fee)
- Quantity limits change with the product (cupcakes 6–120, cakes 1–5)
- Friendly error messages under each field; the submit button locks while sending, so double clicks can't create duplicate orders
- Each baker has a personal link: `order.html?baker=<username>`

**Baker accounts** (`register.html`, `login.html`)
- Register with bakery name, username and password (8+ characters with a letter and a number)
- Login with a session cookie; logout

**Baker dashboard** (`dashboard.html`)
- Only the logged-in baker's orders
- Status counts that work as filters, search (name, email, order number), and 4 sort options
- Change status from a dropdown, edit an order in a pop-up (price recalculated), delete with confirmation
- "Due soon" badges (Overdue, Today, Tomorrow, In X days)
- Copy / open the personal order link
- On phones the table turns into cards

## Security

- Passwords are stored only as salted **scrypt** hashes, compared with a timing-safe check
- Session cookie is **HttpOnly** and **SameSite=Lax**; a new session id is created at login
- **Authorization:** every order request checks that the order belongs to the logged-in baker (others get 404)
- The **dashboard page itself** is only sent to logged-in bakers
- **Server-side validation** of every field, using the same rules as the browser (`public/js/validation.js`)
- The **price is always calculated on the server**; prices, ids or statuses sent by the browser are ignored
- **Login rate limit:** 5 wrong passwords per username → locked for 15 minutes
- **CSRF protection:** changes must include the `X-Requested-With: fetch` header, which other websites can't add
- **XSS protection:** customer text is always shown with `textContent`, plus a Content-Security-Policy header
- Request size limit (10 KB), and only the `public/` folder is served (server code and `data/` can't be downloaded)

## Project structure

```
cuppy-cakes-manager/
├── server.js              Express server: pages + JSON API
├── server/
│   ├── storage.js         Reads/writes data/users.json and data/orders.json
│   ├── passwords.js       Password hashing and checking
│   └── seed.js            Demo data and "npm run reset"
├── public/                Everything the browser can load
│   ├── index.html         Home page
│   ├── order.html         Customer order form
│   ├── login.html         Baker login
│   ├── register.html      Create account
│   ├── dashboard.html     Baker dashboard
│   ├── 404.html           "Page not found"
│   ├── css/styles.css     Baby pink theme, responsive layout
│   └── js/
│       ├── pricing.js     Price list + calculatePrice() (used by browser AND server)
│       ├── validation.js  validateOrder() (used by browser AND server)
│       ├── store.js       Talks to the API with fetch()
│       ├── order.js       Order form behaviour
│       ├── auth.js        Login / register behaviour
│       └── dashboard.js   Dashboard behaviour
├── data/                  Created when the server runs (not in git)
└── package.json
```

## API

| Method | Path | Login? | What it does |
|---|---|---|---|
| GET | `/api/bakers` | no | List of bakeries (username + name) |
| POST | `/api/orders` | no | Customer submits an order |
| POST | `/api/register` | no | Create a baker account |
| POST | `/api/login` | no | Log in |
| POST | `/api/logout` | — | Log out |
| GET | `/api/me` | — | Who is logged in (`baker: null` if nobody) |
| GET | `/api/orders` | yes | The baker's orders |
| PATCH | `/api/orders/:id` | yes | Change status, or edit the whole order |
| DELETE | `/api/orders/:id` | yes | Delete an order |

## Notes

- Sessions are kept in memory, so restarting the server logs everyone out (orders and accounts are kept in `data/`).
- Online payments, delivery and inventory are outside the scope of this MVP.
