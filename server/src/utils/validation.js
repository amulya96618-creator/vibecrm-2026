export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Quotation', 'Won', 'Lost'];
export const LEAD_SOURCES = ['Website', 'Referral', 'LinkedIn', 'Phone', 'Cold Call', 'Trade Show', 'WhatsApp', 'Other'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const TASK_STATUSES = ['Pending', 'Completed'];
export const QUOTE_STATUSES = ['Draft', 'Sent', 'Accepted', 'Rejected'];
export const ACTIVITY_TYPES = ['Call', 'Email', 'Meeting', 'WhatsApp', 'Note', 'Status Change', 'AI Draft'];

export function isNonEmptyString(val, maxLen = 500) {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

export function isValidEmail(val) {
  if (!val) return true;
  return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export function toNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeStr(val, maxLen = 2000) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function isValidIsoDate(val) {
  if (!val) return true;
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export function calculateQuotationTotals(items, discountPercent, taxPercent) {
  const safeDiscount = Math.min(100, Math.max(0, toNumber(discountPercent, 0)));
  const safeTax = Math.min(100, Math.max(0, toNumber(taxPercent, 0)));

  const normalizedItems = items.map((item) => {
    const qty = Math.max(0.01, toNumber(item.quantity, 1));
    const unitPrice = Math.max(0, toNumber(item.unit_price, 0));
    const lineTotal = roundCurrency(qty * unitPrice);
    return {
      product_id: item.product_id ? Number(item.product_id) : null,
      description: sanitizeStr(item.description, 300),
      quantity: qty,
      unit_price: unitPrice,
      line_total: lineTotal,
    };
  });

  const subtotal = roundCurrency(normalizedItems.reduce((sum, i) => sum + i.line_total, 0));
  const discountAmount = roundCurrency(subtotal * (safeDiscount / 100));
  const taxableAmount = roundCurrency(subtotal - discountAmount);
  const taxAmount = roundCurrency(taxableAmount * (safeTax / 100));
  const total = roundCurrency(taxableAmount + taxAmount);

  return {
    items: normalizedItems,
    discount_percent: safeDiscount,
    tax_percent: safeTax,
    subtotal,
    discount_amount: discountAmount,
    tax_amount: taxAmount,
    total,
  };
}

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}
