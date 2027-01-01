const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDocument } = require('../services/billingDocumentData');
const base = { partyName: 'Direct customer', documentDate: '2027-01-01' };
const general = { ...base, type: 'GENERAL_INVOICE', dueDate: '2027-01-15', items: [{ description: 'Consulting', qty: '2', rate: '1250', gstRate: '18' }, { description: 'Printing', qty: 3, rate: 100, gstRate: 0 }] };
const receipt = { ...base, type: 'PAYMENT_RECEIPT', amount: '1250.50', paymentMode: 'UPI', purpose: 'Advance payment' };

test('general invoices calculate line totals and taxes from arbitrary items', () => {
  const result = normalizeDocument({ ...general, grandTotal: 999999 });
  assert.equal(result.taxableAmount, 2800);
  assert.equal(result.totalTax, 450);
  assert.equal(result.grandTotal, 3250);
  assert.equal(result.items[0].amount, 2950);
  assert.equal(result.status, 'Draft');
  assert.equal(result.partyName, 'Direct customer');
});
test('receipts can be created without customer, quotation or invoice IDs', () => {
  const result = normalizeDocument(receipt);
  assert.equal(result.grandTotal, 1250.50);
  assert.equal(result.status, 'Received');
  assert.equal(result.invoiceReference, '');
});
test('payment vouchers are distinct money-out documents', () => {
  const result = normalizeDocument({ ...receipt, type: 'PAYMENT_VOUCHER', partyName: 'Supplier', paymentMode: 'Cash' });
  assert.equal(result.type, 'PAYMENT_VOUCHER');
  assert.equal(result.status, 'Paid');
  assert.equal(result.grandTotal, 1250.50);
});
test('invalid dates, amounts, party names and payment modes are rejected', () => {
  for (const changes of [{documentDate:'2027-02-30'}, {amount:0}, {amount:-1}, {amount:Infinity}, {amount:''}, {paymentMode:'invalid'}, {partyName:'   '}, {purpose:''}, {type:'__proto__'}]) {
    assert.throws(() => normalizeDocument({ ...receipt, ...changes }));
  }
});
test('invalid line items, dates and zero invoices are rejected', () => {
  for(const changes of [{dueDate:'2026-12-31'}, {items:[]}, {items:[null]}, {items:[{description:'item',qty:0,rate:100}]}, {items:[{description:'item',qty:1,rate:0}]}, {items:[{description:'item',qty:1,rate:-5}]}, {items:[{description:'item',qty:1,rate:10,gstRate:20}]}]) {
    assert.throws(() => normalizeDocument({ ...general, ...changes }));
  }
});
