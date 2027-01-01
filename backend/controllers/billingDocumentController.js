const { randomUUID } = require('crypto');
const BillingDocument = require('../models/BillingDocument');
const { TYPES, normalizeDocument } = require('../services/billingDocumentData');
const { generateBillingPdf } = require('../services/billingPdfService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/apiResponse');
const scope = req => req.user.role === 'HR' ? { createdBy: req.user._id } : {};
const reply = (res, code, data, message) => res.status(code).json(new ApiResponse(code, data, message));
const find = req => /^[a-f0-9]{24}$/i.test(req.params.id) ? BillingDocument.findOne({ _id: req.params.id, ...scope(req) }) : Promise.resolve(null);
const create = catchAsync(async (req, res) => {
  let data;
  try { data = normalizeDocument(req.body || {}); }
  catch (err) { return reply(res, 400, null, err.message); }
  // Independent namespaces; random suffix avoids duplicate numbers on concurrent creation.
  const documentNo = TYPES[data.type].prefix + '-' + data.documentDate.toISOString().slice(0,10).replace(/-/g, '') + '-' + randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  const doc = await BillingDocument.create({ ...data, documentNo, createdBy: req.user._id });
  return reply(res, 201, doc, 'Document created successfully');
});
const list = catchAsync(async (req, res) => reply(res, 200, await BillingDocument.find(scope(req)).sort({ createdAt: -1 }), 'Documents fetched'));
const get = catchAsync(async (req, res) => {
  const doc = await find(req);
  return doc ? reply(res, 200, doc, 'Document fetched') : reply(res, 404, null, 'Document not found');
});
const status = catchAsync(async (req, res) => {
  const doc = await find(req);
  if (!doc) return reply(res, 404, null, 'Document not found');
  const next = req.body.status;
  const canSend = doc.type === 'GENERAL_INVOICE' && doc.status === 'Draft' && next === 'Sent';
  const canCancel = req.user.role === 'Admin' && doc.status !== 'Cancelled' && next === 'Cancelled';
  if (!canSend && !canCancel) return reply(res, 400, null, 'Invalid status change');
  const updated = await BillingDocument.findOneAndUpdate({ _id: doc._id, status: doc.status, ...scope(req) }, { $set: { status: next } }, { new: true, runValidators: true });
  return updated ? reply(res, 200, updated, 'Status updated') : reply(res, 409, null, 'Document changed. Please refresh.');
});
const download = catchAsync(async (req, res) => {
  const doc = await find(req);
  if (!doc) return reply(res, 404, null, 'Document not found');
  const pdf = Buffer.from(await generateBillingPdf(doc.toObject()));
  if (pdf.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Invalid PDF');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + doc.documentNo.replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf"', 'Content-Length': String(pdf.length), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  return res.end(pdf);
});
module.exports = { create, list, get, status, download };
