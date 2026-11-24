/*
 * validation.js — rules for what makes an order valid.
 *
 * Used by the customer order form AND the baker's edit form, so the rules are written once.
 * The future Node.js server will run these same checks again (server-side validation),
 * because anything in the browser can be bypassed.
 *
 * validateOrder(data) returns an object of { fieldName: "error message" }.
 * An empty object means the order is valid.
 */
(function (exportTo, Pricing) {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PHONE_PATTERN = /^[0-9+()\-.\s]{7,20}$/;
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  function validateOrder(data, options) {
    const opts = options || {};
    const errors = {};
    const P = Pricing.PRICING;

    const name = String(data.customerName || '').trim();
    if (name.length < 2) errors.customerName = 'Please enter your full name.';
    else if (name.length > 80) errors.customerName = 'Name must be 80 characters or fewer.';

    const email = String(data.customerEmail || '').trim();
    if (!email) errors.customerEmail = 'Please enter your email address.';
    else if (!EMAIL_PATTERN.test(email)) errors.customerEmail = 'Please enter a valid email, e.g. name@example.com.';

    const phone = String(data.customerPhone || '').trim();
    if (phone && !PHONE_PATTERN.test(phone)) errors.customerPhone = 'Phone can only contain numbers, spaces, and + ( ) - .';

    const product = P.products[data.product];
    if (!product) errors.product = 'Please choose a product.';

    const quantity = Number(data.quantity);
    if (data.quantity === '' || data.quantity === undefined || !Number.isInteger(quantity)) {
      errors.quantity = 'Please enter a whole number.';
    } else if (product && (quantity < product.min || quantity > product.max)) {
      errors.quantity = `${product.label}: order between ${product.min} and ${product.max}.`;
    }

    if (!P.flavours[data.flavour]) errors.flavour = 'Please choose a flavour.';
    if (!P.decorations[data.decoration]) errors.decoration = 'Please choose a decoration style.';

    const date = String(data.pickupDate || '');
    if (!DATE_PATTERN.test(date) || Number.isNaN(Date.parse(date))) {
      errors.pickupDate = 'Please choose a pickup date.';
    } else if (!opts.allowPastDates) {
      const days = Pricing.daysUntil(date);
      if (days < P.minLeadDays) errors.pickupDate = 'Pickup must be at least 1 day from today.';
      else if (days > 365) errors.pickupDate = 'Pickup must be within the next year.';
    }

    if (String(data.instructions || '').length > 1000) {
      errors.instructions = 'Please keep special requests under 1000 characters.';
    }

    return errors;
  }

  exportTo.validateOrder = validateOrder;
})(
  typeof module !== 'undefined' ? module.exports : (window.Validation = {}),
  typeof module !== 'undefined' ? require('./pricing') : window.Pricing
);
