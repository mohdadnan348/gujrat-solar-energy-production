const TYPES = {
  GENERAL_INVOICE: { title: 'Invoice', prefix: 'GINV', status: 'Draft' },
  PAYMENT_RECEIPT: { title: 'Payment Receipt', prefix: 'REC', status: 'Received' },
  PAYMENT_VOUCHER: { title: 'Payment Voucher', prefix: 'PV', status: 'Paid' },
};
const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'];
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
const text = (value, name, max, required = false) => {
  if (value != null && typeof value !== 'string') throw new Error(name + ' must be text');
  const result = (value || '').trim();
  if (required && !result) throw new Error(name + ' is required');
  if (result.length > max) throw new Error(name + ' must be at most ' + max + ' characters');
  return result;
};
const number = (value, name, min = 0, max = 1000000000) => {
  if ((typeof value !== 'string' && typeof value !== 'number') || String(value).trim() === '') throw new Error(name + ' is required');
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error('Invalid ' + name);
  return n;
};
const date = (value, name) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(name + ' is required');
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error('Invalid ' + name);
  return parsed;
};
function normalizeDocument(body) {
  if (!Object.hasOwn(TYPES, body.type)) throw new Error('Invalid document type');
  const base = {
    type: body.type,
    partyName: text(body.partyName, 'Party name', 200, true),
    partyPhone: text(body.partyPhone, 'Phone', 40),
    partyAddress: text(body.partyAddress, 'Address', 500),
    partyGstin: text(body.partyGstin, 'GSTIN', 30),
    documentDate: date(body.documentDate, 'Document date'),
    notes: text(body.notes, 'Notes', 1500),
    status: TYPES[body.type].status,
  };
  if (body.type === 'GENERAL_INVOICE') {
    const dueDate = date(body.dueDate, 'Due date');
    if (dueDate < base.documentDate) throw new Error('Due date must be on or after invoice date');
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) throw new Error('Enter between 1 and 100 invoice items');
    const items = body.items.map((item, i) => {
      if (!item || typeof item !== 'object') throw new Error('Invalid item ' + (i + 1));
      const description = text(item.description, 'Item description', 300, true);
      const qty = number(item.qty, 'quantity', 0.001, 1000000);
      const rate = round(number(item.rate, 'rate'));
      const gstRate = number(item.gstRate ?? 0, 'GST rate', 0, 100);
      if (![0, 5, 12, 18, 28].includes(gstRate)) throw new Error('Unsupported GST rate');
      const taxableValue = round(qty * rate);
      const taxAmount = round(taxableValue * gstRate / 100);
      return { description, qty, rate, gstRate, taxableValue, taxAmount, amount: round(taxableValue + taxAmount) };
    });
    const taxableAmount = round(items.reduce((s, item) => s + item.taxableValue, 0));
    const totalTax = round(items.reduce((s, item) => s + item.taxAmount, 0));
    const grandTotal = round(taxableAmount + totalTax);
    if (grandTotal <= 0 || grandTotal > 1000000000) throw new Error('Invoice total must be greater than zero and at most ₹100 crore');
    return { ...base, dueDate, items, taxableAmount, totalTax, grandTotal };
  }
  const grandTotal = round(number(body.amount, 'payment amount', 0.01));
  if (!PAYMENT_MODES.includes(body.paymentMode)) throw new Error('Select a payment mode');
  return {
    ...base, grandTotal,
    purpose: text(body.purpose, 'Payment purpose', 500, true),
    paymentMode: body.paymentMode,
    paymentReference: text(body.paymentReference, 'Transaction reference', 100),
    invoiceReference: text(body.invoiceReference, 'Invoice reference', 100),
  };
}
module.exports = { TYPES, PAYMENT_MODES, normalizeDocument, round };
