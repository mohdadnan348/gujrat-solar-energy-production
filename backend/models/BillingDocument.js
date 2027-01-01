const mongoose = require('mongoose');
const { TYPES, PAYMENT_MODES } = require('../services/billingDocumentData');
const itemSchema = new mongoose.Schema({
  description: { type: String, required: true },
  qty: { type: Number, required: true },
  rate: { type: Number, required: true },
  gstRate: Number, taxableValue: Number, taxAmount: Number, amount: Number,
}, { _id: false });
const schema = new mongoose.Schema({
  type: { type: String, enum: Object.keys(TYPES), required: true },
  documentNo: { type: String, required: true, unique: true, maxlength: 40 },
  partyName: { type: String, required: true, maxlength: 200 },
  partyPhone: String, partyAddress: String, partyGstin: String,
  documentDate: { type: Date, required: true },
  dueDate: Date,
  items: [itemSchema],
  taxableAmount: Number, totalTax: Number,
  grandTotal: { type: Number, required: true, min: 0.01 },
  paymentMode: { type: String, enum: PAYMENT_MODES },
  purpose: String, paymentReference: String, invoiceReference: String,
  notes: String,
  status: { type: String, enum: ['Draft', 'Sent', 'Received', 'Paid', 'Cancelled'], required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });
module.exports = mongoose.model('BillingDocument', schema);
