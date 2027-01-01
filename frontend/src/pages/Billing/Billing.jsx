import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { FiArrowDownLeft, FiArrowUpRight, FiArrowLeft, FiArrowRight, FiDownload, FiEye, FiFileText, FiPlus, FiSearch, FiSun, FiTrash2 } from 'react-icons/fi';
import Button from '../../components/Common/Button';
import Table from '../../components/Common/Table';
import Loader from '../../components/Common/Loader';
import billingService from '../../services/billingDocumentService';
import invoiceService from '../../services/invoiceService';
import '../Admin/Invoices/InvoiceList.css';
import './Billing.css';

const TYPES = {
  SOLAR_INVOICE: { title: 'Solar Invoice', icon: FiSun, description: 'Existing solar and quotation billing', accent: 'solar' },
  GENERAL_INVOICE: { title: 'General Invoice', icon: FiFileText, description: 'Any product, service or work', accent: 'general' },
  PAYMENT_RECEIPT: { title: 'Payment Receipt', icon: FiArrowDownLeft, description: 'Record money received', accent: 'received' },
  PAYMENT_VOUCHER: { title: 'Payment Voucher', icon: FiArrowUpRight, description: 'Record money paid out', accent: 'paid' },
};
const MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'];
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);
const formatDate = d => d ? new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC' }) : '—';
const dateToday = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
const errMessage = (err, fallback) => err.response?.data?.message || err.message || fallback;
const useBase = () => useLocation().pathname.startsWith('/hr/') ? '/hr/invoices' : '/admin/invoices';
const statusClass = value => ({ Draft: 'status-draft', Sent:'status-sent', 'Partially Paid':'status-partial', Paid:'status-paid', Received:'status-paid', Overdue:'status-overdue', Cancelled:'status-cancelled' }[value] || '');
const Badge = ({ status }) => <span className={'status-badge ' + statusClass(status)}>{status}</span>;
const receiptState = doc => ({
  partyName: doc.partyName || doc.customer?.name || '',
  partyPhone: doc.partyPhone || doc.customer?.mobile || doc.customer?.phone || '',
  partyAddress: doc.partyAddress || doc.customer?.address || '',
  invoiceReference: doc.documentNo || doc.invoiceNo || '',
  purpose: 'Payment against invoice ' + (doc.documentNo || doc.invoiceNo || ''),
});

export function BillingList() {
  const base = useBase();
  const admin = base.startsWith('/admin');
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [updating, setUpdating] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    // A failure in one endpoint should not hide records from the other.
    const [solar, docs] = await Promise.allSettled([invoiceService.getAll(), billingService.getAll()]);
    const errors = [];
    if (solar.status === 'rejected') errors.push('Solar invoices could not be loaded.');
    if (docs.status === 'rejected') errors.push('New billing documents could not be loaded.');
    setError(errors.join(' '));
    setRecords([
      ...(solar.status === 'fulfilled' && Array.isArray(solar.value) ? solar.value.map(i => ({...i, type:'SOLAR_INVOICE', documentNo:i.invoiceNo, partyName:i.customer?.name || '—', documentDate:i.invoiceDate})) : []),
      ...(docs.status === 'fulfilled' && Array.isArray(docs.value) ? docs.value : []),
    ].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  const filtered = useMemo(() => records.filter(r => (!type || r.type === type) && (!status || r.status === status) &&
    [r.documentNo, r.partyName, r.invoiceReference, r.paymentReference].filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase())), [records,type,status,search]);
  const update = async (row, next) => {
    if (!next || updating) return;
    if (next === 'Cancelled' && !window.confirm('Cancel this document? It will remain in history.')) return;
    setUpdating(row._id); setError('');
    try {
      const updated = row.type === 'SOLAR_INVOICE' ? await invoiceService.updateStatus(row._id, next) : await billingService.updateStatus(row._id, next);
      setRecords(prev => prev.map(r => r._id === row._id ? {...r, status: updated.status} : r));
    } catch (err) { setError(errMessage(err,'Status update failed')); }
    finally { setUpdating(''); }
  };
  const columns = [
    { header:'Document no.', render:r=><strong>{r.documentNo}</strong> },
    { header:'Type', render:r=>TYPES[r.type]?.title || r.type },
    { header:'Customer / party', accessor:'partyName' },
    { header:'Date', render:r=>formatDate(r.documentDate) },
    { header:'Amount', render:r=>money(r.grandTotal) },
    { header:'Status', render:r=><Badge status={r.status}/> },
    { header:'Actions', render:r=>{
      const isInvoice = ['SOLAR_INVOICE','GENERAL_INVOICE'].includes(r.type);
      const canSend = isInvoice && (r.status === 'Draft' || (admin && r.type === 'SOLAR_INVOICE' && !['Sent', 'Cancelled'].includes(r.status)));
      const canCancel = admin && r.status !== 'Cancelled';
      return <div className="billing-row-actions">
        <button className="icon-btn view" title="View document" aria-label={'View ' + r.documentNo} onClick={()=>navigate(base + (r.type === 'SOLAR_INVOICE' ? '/' : '/documents/') + r._id)}><FiEye/></button>
        {(canSend || canCancel) && <select className="invoice-status-select" aria-label={'Change status for ' + r.documentNo} value="" disabled={!!updating} onChange={e=>update(r,e.target.value)}><option value="">Status</option>{canSend && <option value="Sent">Sent</option>}{canCancel && <option value="Cancelled">Cancel</option>}</select>}
      </div>;
    }},
  ];
  return <div className="invoice-page billing-page">
    <div className="page-header"><div><h1>Billing &amp; Payments</h1><p>Create invoices and payment documents, and manage your records.</p></div></div>
    <div className="billing-choices">{Object.entries(TYPES).map(([key, data])=>{
      const Icon = data.icon;
      return <button type="button" key={key} className={'billing-choice ' + data.accent} onClick={()=>navigate(base + (key === 'SOLAR_INVOICE' ? '/create' : '/documents/create/' + key))}>
        <span className="billing-choice-icon"><Icon/></span><span className="billing-choice-title">{data.title}</span><span className="billing-choice-description">{data.description}</span><span className="billing-choice-link">Create <FiArrowRight/></span>
      </button>;
    })}</div>
    <section className="billing-history">
      <div className="billing-history-heading"><h2>Document History</h2><Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button></div>
      {error && <p className="billing-error" role="alert">{error}</p>}
      <div className="billing-filters">
        <div className="search-box"><FiSearch className="search-icon"/><input aria-label="Search documents" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search number, party or reference..."/></div>
        <select aria-label="Filter document type" value={type} onChange={e=>setType(e.target.value)}><option value="">All document types</option>{Object.entries(TYPES).map(([k,v])=><option key={k} value={k}>{v.title}</option>)}</select>
        <select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{['Draft','Sent','Partially Paid','Paid','Received','Overdue','Cancelled'].map(s=><option key={s}>{s}</option>)}</select>
      </div>
      <Table columns={columns} data={filtered} isLoading={loading} emptyMessage="No documents found."/>
    </section>
  </div>;
}

const newItem = () => ({ description:'', qty:'1', rate:'', gstRate:'0' });
const round = n => Math.round((n + Number.EPSILON)*100)/100;
const Field = ({ label, optional, children, wide }) => <label className={'billing-field' + (wide ? ' billing-wide' : '')}><span>{label}{optional && <small> (optional)</small>}</span>{children}</label>;

export function CreateBillingDocument() {
  const base = useBase();
  const navigate = useNavigate();
  const { type } = useParams();
  const prefill = useLocation().state || {};
  const [form, setForm] = useState(() => ({
    partyName:prefill.partyName || '', partyPhone:prefill.partyPhone || '',
    partyAddress:prefill.partyAddress || '', partyGstin:'',
    documentDate:dateToday(), dueDate:dateToday(), notes:'',
    amount:'', paymentMode:'', purpose:prefill.purpose || '',
    invoiceReference:prefill.invoiceReference || '', paymentReference:'',
  }));
  const [items,setItems] = useState([newItem()]);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const invoice = type === 'GENERAL_INVOICE';
  const receipt = type === 'PAYMENT_RECEIPT';
  const select = TYPES[type];
  const field = key => ({value:form[key], onChange:e=>setForm(prev=>({...prev,[key]:e.target.value}))});
  const itemChange = (index,key,value) => setItems(prev=>prev.map((i,n)=>n===index?{...i,[key]:value}:i));
  const line = item => { const subtotal=round(Number(item.rate || 0)*Number(item.qty || 0)); const tax=round(subtotal*Number(item.gstRate || 0)/100); return { subtotal,tax,total:round(subtotal+tax) }; };
  const subtotal = round(items.reduce((s,i)=>s+line(i).subtotal,0));
  const tax = round(items.reduce((s,i)=>s+line(i).tax,0));
  const total = invoice ? round(subtotal+tax) : Number(form.amount || 0);
  if (!select || type === 'SOLAR_INVOICE') return <div className="billing-page"><p>Unknown document type.</p><Button onClick={()=>navigate(base)}>Back to Billing &amp; Payments</Button></div>;
  const submit = async e => {
    e.preventDefault(); if (saving) return; setSaving(true); setError('');
    try {
      const doc = await billingService.create({...form, type, items:invoice ? items : undefined});
      navigate(base + '/documents/' + doc._id, { replace:true });
    } catch(err) { setError(errMessage(err,'Unable to create document')); }
    finally {setSaving(false);}
  };
  return <div className="billing-page">
    <button className="billing-back" type="button" onClick={()=>navigate(base)}><FiArrowLeft/> Billing &amp; Payments</button>
    <div className="page-header"><div><h1>Create {select.title}</h1><p>{invoice ? 'Enter any product or service — no solar or quotation details required.' : 'Enter payment details directly. An existing invoice is not required.'}</p></div></div>
    <form className="billing-form" onSubmit={submit}>
      {error && <p className="billing-error" role="alert">{error}</p>}
      <section className="billing-panel"><h2>{invoice?'Bill to':receipt?'Received from':'Paid to'}</h2>
        <div className="billing-grid">
          <Field label={invoice?'Customer / company name':receipt?'Payer name':'Payee name'}><input required maxLength={200} {...field('partyName')} placeholder="Enter person or company name"/></Field>
          <Field label="Phone" optional><input type="tel" maxLength={40} {...field('partyPhone')}/></Field>
          <Field label="Address" optional wide><textarea rows={2} maxLength={500} {...field('partyAddress')}/></Field>
          {invoice && <Field label="GSTIN" optional><input maxLength={30} {...field('partyGstin')}/></Field>}
          <Field label={invoice?'Invoice date':'Payment date'}><input required type="date" {...field('documentDate')}/></Field>
          {invoice && <Field label="Due date"><input required type="date" min={form.documentDate} {...field('dueDate')}/></Field>}
        </div>
      </section>
      {invoice ? <section className="billing-panel">
        <div className="billing-history-heading"><h2>Items / services</h2><Button variant="secondary" icon={<FiPlus/>} disabled={items.length>=100} onClick={()=>setItems(prev=>[...prev,newItem()])}>Add item</Button></div>
        <div className="billing-items">{items.map((item,index)=><div className="billing-item" key={index}>
          <Field label="Description"><input required maxLength={300} placeholder="Product or service" value={item.description} onChange={e=>itemChange(index,'description',e.target.value)}/></Field>
          <Field label="Quantity"><input required type="number" min="0.001" max="1000000" step="any" value={item.qty} onChange={e=>itemChange(index,'qty',e.target.value)}/></Field>
          <Field label="Rate (₹)"><input required type="number" min="0" max="1000000000" step="0.01" value={item.rate} onChange={e=>itemChange(index,'rate',e.target.value)}/></Field>
          <Field label="GST"><select value={item.gstRate} onChange={e=>itemChange(index,'gstRate',e.target.value)}>{[0,5,12,18,28].map(g=><option key={g} value={g}>{g}%</option>)}</select></Field>
          <div className="billing-line-total"><small>Total</small><strong>{money(line(item).total)}</strong></div>
          <button type="button" className="billing-remove" aria-label={'Remove item '+(index+1)} disabled={items.length===1} onClick={()=>setItems(prev=>prev.filter((_,n)=>n!==index))}><FiTrash2/></button>
        </div>)}</div>
      </section> : <section className="billing-panel"><h2>Payment details</h2><div className="billing-grid">
        <Field label="Amount (₹)"><input required type="number" min="0.01" max="1000000000" step="0.01" {...field('amount')} placeholder="0.00"/></Field>
        <Field label="Payment mode"><select required {...field('paymentMode')}><option value="">Select mode</option>{MODES.map(m=><option key={m}>{m}</option>)}</select></Field>
        <Field label="Payment purpose" wide><textarea required maxLength={500} rows={2} {...field('purpose')} placeholder="What was the payment for?"/></Field>
        <Field label="Transaction reference" optional><input maxLength={100} {...field('paymentReference')} placeholder="UPI ID / bank or cheque reference"/></Field>
        <Field label="Related invoice number" optional><input maxLength={100} {...field('invoiceReference')} placeholder="Invoice no. (if applicable)"/></Field>
      </div><p className="billing-hint">This creates an independent payment document. An invoice reference is informational and does not change the invoice balance or status.</p></section>}
      <section className="billing-panel"><Field label="Notes" optional wide><textarea maxLength={1500} rows={3} {...field('notes')}/></Field></section>
      <div className="billing-summary">
        {invoice && <div className="billing-summary-math"><span>Subtotal <strong>{money(subtotal)}</strong></span><span>GST <strong>{money(tax)}</strong></span></div>}
        <div><small>{invoice?'Amount payable':receipt?'Amount received':'Amount paid'}</small><strong>{money(total)}</strong></div>
        <div className="billing-form-actions"><Button variant="secondary" onClick={()=>navigate(base)} disabled={saving}>Cancel</Button><Button type="submit" icon={<FiFileText/>} isLoading={saving}>Generate {invoice?'Invoice':receipt?'Receipt':'Voucher'}</Button></div>
      </div>
    </form>
  </div>;
}

export function BillingDocumentView() {
  const base = useBase();
  const navigate = useNavigate();
  const { id } = useParams();
  const [doc,setDoc] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    let active = true;
    setDoc(null); setError('');
    billingService.getById(id).then(data=>{if(active)setDoc(data);}).catch(err=>{if(active)setError(errMessage(err,'Unable to load document'));});
    return ()=>{active=false;};
  },[id]);
  const download = async () => {
    if(busy)return; setBusy(true);setError('');
    try {
      const bytes=await billingService.downloadPdf(id);
      const blob=new Blob([bytes],{type:'application/pdf'});
      if(await blob.slice(0,5).text()!=='%PDF-')throw new Error('Server did not return a valid PDF');
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a'); link.href=url;link.download=doc.documentNo.replace(/[^a-z0-9_-]/gi,'_')+'.pdf';document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(err){setError(errMessage(err,'PDF download failed'));}
    finally {setBusy(false);}
  };
  const changeStatus=async status=>{
    if(busy || (status==='Cancelled' && !window.confirm('Cancel this document?')))return;
    setBusy(true);setError('');
    try{setDoc(await billingService.updateStatus(id,status));}catch(err){setError(errMessage(err,'Unable to update status'));}
    finally{setBusy(false);}
  };
  if(!doc)return <div className="billing-page"><button className="billing-back" onClick={()=>navigate(base)}><FiArrowLeft/> Billing &amp; Payments</button>{error?<p className="billing-error" role="alert">{error}</p>:<Loader text="Loading document..."/>}</div>;
  const invoice=doc.type==='GENERAL_INVOICE', receipt=doc.type==='PAYMENT_RECEIPT';
  const title=invoice?'Invoice':TYPES[doc.type]?.title;
  return <div className="billing-page">
    <button className="billing-back" onClick={()=>navigate(base)}><FiArrowLeft/> Billing &amp; Payments</button>
    <div className="page-header"><div><h1>{TYPES[doc.type]?.title}</h1><p>{doc.documentNo}</p></div><div className="billing-form-actions"><Button variant="secondary" icon={<FiDownload/>} disabled={busy} onClick={download}>Download PDF</Button>{invoice && doc.status!=='Cancelled' && <Button icon={<FiPlus/>} onClick={()=>navigate(base + '/documents/create/PAYMENT_RECEIPT', { state: receiptState(doc) })}>Create Payment Receipt</Button>}</div></div>
    {error && <p className="billing-error" role="alert">{error}</p>}
    <article className="billing-preview">
      <header><div><h2>GUJRAT SOLAR ENERGY</h2><p>{title.toUpperCase()}</p></div><Badge status={doc.status}/></header>
      <div className="billing-grid billing-preview-details"><div><small>Document no.</small><strong>{doc.documentNo}</strong></div><div><small>{invoice?'Invoice date':'Payment date'}</small><strong>{formatDate(doc.documentDate)}</strong></div>{invoice&&<div><small>Due date</small><strong>{formatDate(doc.dueDate)}</strong></div>}</div>
      <section><small>{invoice?'Bill to':receipt?'Received from':'Paid to'}</small><h3>{doc.partyName}</h3>{doc.partyPhone&&<p>{doc.partyPhone}</p>}{doc.partyAddress&&<p>{doc.partyAddress}</p>}{doc.partyGstin&&<p>GSTIN: {doc.partyGstin}</p>}</section>
      {invoice?<><Table data={doc.items||[]} columns={[{header:'Item / service',accessor:'description'},{header:'Quantity',accessor:'qty'},{header:'Rate',render:r=>money(r.rate)},{header:'GST',render:r=>r.gstRate+'% ('+money(r.taxAmount)+')'},{header:'Amount',render:r=>money(r.amount)}]}/><div className="billing-summary-math"><span>Subtotal <strong>{money(doc.taxableAmount)}</strong></span><span>GST <strong>{money(doc.totalTax)}</strong></span></div></>:<section><small>Payment for</small><h3>{doc.purpose}</h3><div className="billing-grid billing-preview-details"><div><small>Payment mode</small><strong>{doc.paymentMode}</strong></div>{doc.paymentReference&&<div><small>Transaction reference</small><strong>{doc.paymentReference}</strong></div>}{doc.invoiceReference&&<div><small>Related invoice</small><strong>{doc.invoiceReference}</strong></div>}</div></section>}
      <div className="billing-preview-total"><span>{invoice?'Amount payable':receipt?'Amount received':'Amount paid'}</span><strong>{money(doc.grandTotal)}</strong></div>
      {doc.notes&&<section><small>Notes</small><p>{doc.notes}</p></section>}
      {doc.status==='Cancelled'&&<p className="billing-error">Cancelled — this document is no longer valid.</p>}
      <div className="billing-form-actions">{invoice&&doc.status==='Draft'&&<Button disabled={busy} onClick={()=>changeStatus('Sent')}>Mark as Sent</Button>}{base.startsWith('/admin')&&doc.status!=='Cancelled'&&<Button variant="secondary" disabled={busy} onClick={()=>changeStatus('Cancelled')}>Cancel document</Button>}</div>
    </article>
  </div>;
}
