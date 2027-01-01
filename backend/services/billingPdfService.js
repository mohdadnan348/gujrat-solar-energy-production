const { TYPES } = require('./billingDocumentData');
const { renderHtmlPdf, COMPANY, escapeHtml: e, money, imageData } = require('./invoicePdfService');
const fmt = n => '₹' + money(n);
const date = value => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const detail = (label, value) => value ? '<div><small>' + e(label) + '</small><strong>' + e(value) + '</strong></div>' : '';
function buildBillingHtml(doc) {
  const invoice = doc.type === 'GENERAL_INVOICE';
  const receipt = doc.type === 'PAYMENT_RECEIPT';
  const heading = TYPES[doc.type].title;
  const partyLabel = invoice ? 'Bill to' : receipt ? 'Received from' : 'Paid to';
  const amountLabel = invoice ? 'Amount payable' : receipt ? 'Amount received' : 'Amount paid';
  const logo = imageData('gujarat-solar-logo.png');
  const signature = imageData('authorized-signature.png');
  const itemTable = invoice ? `<table><thead><tr><th>Item / service</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr></thead><tbody>${doc.items.map(i => `<tr><td>${e(i.description)}</td><td>${e(i.qty)}</td><td>${fmt(i.rate)}</td><td>${e(i.gstRate)}%<br>${fmt(i.taxAmount)}</td><td>${fmt(i.amount)}</td></tr>`).join('')}</tbody></table><div class="totals"><div>Subtotal <strong>${fmt(doc.taxableAmount)}</strong></div><div>GST <strong>${fmt(doc.totalTax)}</strong></div></div>` : `<section class="payment"><small>Payment for</small><p>${e(doc.purpose)}</p><div class="grid">${detail('Payment mode', doc.paymentMode)}${detail('Transaction reference', doc.paymentReference)}${detail('Invoice reference', doc.invoiceReference)}</div></section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(heading)} ${e(doc.documentNo)}</title><style>
  *{box-sizing:border-box} @page{size:A4;margin:13mm} body{margin:0;font:13px Arial,sans-serif;color:#233142;overflow-wrap:anywhere} header{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:18px;border-bottom:3px solid #257d60} h1{font-size:30px;color:#185e49;margin:22px 0 12px} h2{margin:0 0 6px;font-size:18px} header p{font-size:11px;line-height:1.5;margin:0} img.logo{max-width:90px;max-height:90px;object-fit:contain} small{display:block;color:#546579;font-size:11px;font-weight:600;margin-bottom:5px} strong{font-weight:700} .grid{display:grid;grid-template-columns:1fr 1fr;gap:18px} .meta,.party,.payment{border:1px solid #dce4e8;padding:17px;margin:14px 0;border-radius:5px} .party p,.payment p{margin:5px 0 16px;white-space:pre-wrap} table{border-collapse:collapse;width:100%;margin:20px 0 10px;table-layout:fixed} th,td{padding:10px 6px;border-bottom:1px solid #e2e8eb;text-align:right;vertical-align:top} th{background:#eaf4f0} th:first-child,td:first-child{text-align:left;width:38%} tr{break-inside:avoid} thead{display:table-header-group} .totals{margin-left:auto;width:46%}.totals div{display:flex;justify-content:space-between;padding:5px 0}.amount{background:#eaf4f0;border-left:4px solid #257d60;padding:16px;margin-top:16px;display:flex;justify-content:space-between;gap:10px;align-items:center;break-inside:avoid}.amount strong{font-size:24px;color:#185e49}.notes{white-space:pre-wrap;margin-top:20px}.signature{text-align:right;margin-top:32px;break-inside:avoid}.signature img{width:115px;height:52px;object-fit:contain}.cancelled{color:#b91c1c;font-weight:bold}.footer{border-top:1px solid #dce4e8;margin-top:22px;padding-top:10px;color:#64748b;font-size:10px}
  </style></head><body><header><div><h2>${e(COMPANY.name)}</h2><p>GSTIN: ${e(COMPANY.gstin)}<br>${COMPANY.addressLines.map(e).join(', ')}<br>${e(COMPANY.mobile)} · ${e(COMPANY.email)}</p></div>${logo ? `<img class="logo" src="${logo}" alt="Company logo">` : ''}</header>
  <h1>${e(heading)}</h1>${doc.status === 'Cancelled' ? '<p class="cancelled">CANCELLED — not valid for payment</p>' : ''}
  <section class="meta grid">${detail(heading + ' no.', doc.documentNo)}${detail(invoice ? 'Invoice date' : 'Payment date', date(doc.documentDate))}${invoice ? detail('Due date', date(doc.dueDate)) + detail('Status', doc.status) : ''}</section>
  <section class="party"><small>${partyLabel}</small><strong>${e(doc.partyName)}</strong><p>${[doc.partyPhone, doc.partyAddress, doc.partyGstin ? 'GSTIN: ' + doc.partyGstin : ''].filter(Boolean).map(e).join('<br>')}</p></section>
  ${itemTable}<div class="amount"><span>${amountLabel}</span><strong>${fmt(doc.grandTotal)}</strong></div>
  ${doc.notes ? `<div class="notes"><small>Notes</small>${e(doc.notes)}</div>` : ''}
  <div class="signature"><strong>For ${e(COMPANY.name)}</strong><br>${signature ? `<img src="${signature}" alt="Authorized signature"><br>` : '<br><br>'}Authorized Signatory</div><div class="footer">Digitally generated document · ${e(COMPANY.website)}</div></body></html>`;
}
const generateBillingPdf = doc => renderHtmlPdf(buildBillingHtml(doc));
module.exports = { generateBillingPdf, buildBillingHtml };
