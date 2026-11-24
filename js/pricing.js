/*
 * pricing.js — the ONE place where prices live.
 *
 * Right now the order form uses it to show a live estimate as the customer picks options.
 *
 * Later, the Node.js back end will require() this same file so the server can recalculate
 * the price itself when an order is submitted. (A server should never trust a price sent by
 * the browser, because a user could edit it.)
 *
 * The wrapper at the bottom makes the same code work in both the browser and Node.js.
 */
(function (exportTo) {
  const PRICING = {
    // unitPrice is the price of ONE item. min/max limit how many can be ordered.
    products: {
      'cupcakes':      { label: 'Cupcakes',           unitPrice: 3.0,  min: 6,  max: 120 },
      'mini-cupcakes': { label: 'Mini cupcakes',      unitPrice: 1.75, min: 12, max: 200 },
      'cake-6':        { label: '6" round cake',      unitPrice: 45,   min: 1,  max: 5 },
      'cake-8':        { label: '8" round cake',      unitPrice: 60,   min: 1,  max: 5 },
      'cake-10':       { label: '10" round cake',     unitPrice: 80,   min: 1,  max: 5 },
    },

    // extra = percentage added on top of the base price (0.15 = +15%)
    flavours: {
      'vanilla':        { label: 'Vanilla',        extra: 0 },
      'chocolate':      { label: 'Chocolate',      extra: 0 },
      'lemon':          { label: 'Lemon',          extra: 0 },
      'red-velvet':     { label: 'Red velvet',     extra: 0.15 },
      'salted-caramel': { label: 'Salted caramel', extra: 0.15 },
    },

    decorations: {
      'simple':  { label: 'Simple (classic swirl / buttercream)', extra: 0 },
      'custom':  { label: 'Custom design (colours, piping, theme)', extra: 0.25 },
      'premium': { label: 'Premium (fondant, toppers, detailed art)', extra: 0.5 },
    },

    glutenFreeExtra: 0.15, // +15%
    rushFee: 10,           // flat fee when pickup is soon
    rushDays: 3,           // "soon" = within this many days of today
    minLeadDays: 1,        // pickup must be at least this many days from today
  };

  // Number of whole days from today to the given "YYYY-MM-DD" date.
  function daysUntil(dateString, today) {
    const now = today ? new Date(today) : new Date();
    const start = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = String(dateString).split('-').map(Number);
    const target = Date.UTC(y, m - 1, d);
    return Math.round((target - start) / 86400000);
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /*
   * Calculates the estimated price of an order.
   * Returns { total, lines } where lines is a list of { label, amount } for the breakdown,
   * or null if the product isn't chosen yet.
   */
  function calculatePrice(order) {
    const product = PRICING.products[order.product];
    const quantity = Number(order.quantity);
    if (!product || !Number.isFinite(quantity) || quantity <= 0) return null;

    const base = product.unitPrice * quantity;
    const lines = [
      { label: `${quantity} × ${product.label} @ $${product.unitPrice.toFixed(2)}`, amount: base },
    ];

    const flavour = PRICING.flavours[order.flavour];
    if (flavour && flavour.extra > 0) {
      lines.push({ label: `${flavour.label} flavour (+${flavour.extra * 100}%)`, amount: base * flavour.extra });
    }

    const decoration = PRICING.decorations[order.decoration];
    if (decoration && decoration.extra > 0) {
      lines.push({ label: `${decoration.label.split(' (')[0]} decoration (+${decoration.extra * 100}%)`, amount: base * decoration.extra });
    }

    if (order.glutenFree === true || order.glutenFree === 'true' || order.glutenFree === 'on') {
      lines.push({ label: `Gluten-free (+${PRICING.glutenFreeExtra * 100}%)`, amount: base * PRICING.glutenFreeExtra });
    }

    if (order.pickupDate) {
      const days = daysUntil(order.pickupDate);
      if (days >= 0 && days <= PRICING.rushDays) {
        lines.push({ label: `Rush order (pickup within ${PRICING.rushDays} days)`, amount: PRICING.rushFee });
      }
    }

    const total = lines.reduce((sum, line) => sum + line.amount, 0);
    return {
      total: round2(total),
      lines: lines.map((line) => ({ label: line.label, amount: round2(line.amount) })),
    };
  }

  exportTo.PRICING = PRICING;
  exportTo.calculatePrice = calculatePrice;
  exportTo.daysUntil = daysUntil;
})(typeof module !== 'undefined' ? module.exports : (window.Pricing = {}));
