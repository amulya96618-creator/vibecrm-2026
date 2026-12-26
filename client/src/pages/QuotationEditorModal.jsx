import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { QUOTE_STATUSES, daysFromNowIso, formatCurrency } from '../utils.js';
import { Modal } from '../components/Modal.jsx';

export function QuotationEditorModal({ quoteId, prefillLead, onClose, onSaved, onToast }) {
  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState(prefillLead ? `Proposal: ${prefillLead.title}` : '');
  const [leadId, setLeadId] = useState(prefillLead?.id || '');
  const [customerId, setCustomerId] = useState(prefillLead?.customer_id || '');
  const [status, setStatus] = useState('Draft');
  const [validUntil, setValidUntil] = useState(daysFromNowIso(15));
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(18);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('Payment due within 15 days of acceptance. Prices valid until expiry date.');
  const [items, setItems] = useState([
    { product_id: '', description: '', quantity: 1, unit_price: 0 },
  ]);

  useEffect(() => {
    Promise.all([api.get('/leads'), api.get('/customers'), api.get('/products')])
      .then(([l, c, p]) => {
        setLeads(l.leads || []);
        setCustomers(c.customers || []);
        setProducts(p.products || []);
      })
      .catch(() => {});

    if (quoteId) {
      api.get(`/quotations/${quoteId}`)
        .then(({ quotation: q }) => {
          setTitle(q.title);
          setLeadId(q.lead_id || '');
          setCustomerId(q.customer_id || '');
          setStatus(q.status);
          setValidUntil(q.valid_until || daysFromNowIso(15));
          setDiscountPercent(q.discount_percent);
          setTaxPercent(q.tax_percent);
          setNotes(q.notes || '');
          setTerms(q.terms || '');
          setItems(
            (q.items || []).map((i) => ({
              product_id: i.product_id || '',
              description: i.description,
              quantity: i.quantity,
              unit_price: i.unit_price,
            }))
          );
        })
        .catch((err) => onToast(err.message, 'error'));
    }
  }, [quoteId]);

  function updateItem(idx, patch) {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function applyProduct(idx, productId) {
    const prod = products.find((p) => String(p.id) === String(productId));
    if (!prod) {
      updateItem(idx, { product_id: '' });
      return;
    }
    updateItem(idx, {
      product_id: prod.id,
      description: prod.name,
      unit_price: prod.unit_price,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0);
  const discPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const taxPct = Math.min(100, Math.max(0, Number(taxPercent) || 0));
  const discountAmount = subtotal * (discPct / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = taxableAmount * (taxPct / 100);
  const total = taxableAmount + taxAmount;

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        lead_id: leadId ? Number(leadId) : null,
        customer_id: customerId ? Number(customerId) : null,
        status,
        valid_until: validUntil || null,
        discount_percent: discPct,
        tax_percent: taxPct,
        notes,
        terms,
        items: items.map((i) => ({
          product_id: i.product_id ? Number(i.product_id) : null,
          description: i.description,
          quantity: Number(i.quantity) || 1,
          unit_price: Number(i.unit_price) || 0,
        })),
      };

      const res = quoteId
        ? await api.put(`/quotations/${quoteId}`, payload)
        : await api.post('/quotations', payload);
      onToast(quoteId ? 'Quotation updated.' : 'Quotation created with verified totals.');
      onSaved(res.quotation);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={quoteId ? 'Edit Quotation' : 'Create Quotation'}
      subtitle="Totals are verified on the server upon saving."
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label">Quotation Title *</label>
            <input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Annual CRM Proposal" />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Valid Until</label>
            <input type="date" className="input" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Linked Lead</label>
            <select className="input" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
              <option value="">None</option>
              {leads.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.contact_name})</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Linked Customer</label>
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">None</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>)}
            </select>
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Line Items</h3>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, { product_id: '', description: '', quantity: 1, unit_price: 0 }])}
              className="btn-secondary py-1 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            {items.map((item, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg bg-white p-3 shadow-sm sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-3">
                  <label className="label">Catalog Item</label>
                  <select className="input text-xs" value={item.product_id} onChange={(e) => applyProduct(idx, e.target.value)}>
                    <option value="">Custom item</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label className="label">Description *</label>
                  <input
                    className="input text-xs"
                    required
                    value={item.description}
                    onChange={(e) => updateItem(idx, { description: e.target.value })}
                    placeholder="Service or product description"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Qty *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    className="input text-xs"
                    required
                    value={item.quantity}
                    onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Unit Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input text-xs"
                    required
                    value={item.unit_price}
                    onChange={(e) => updateItem(idx, { unit_price: e.target.value })}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 sm:col-span-1 sm:justify-end">
                  <span className="text-xs font-bold text-slate-700 sm:hidden">
                    {formatCurrency((Number(item.quantity) || 0) * (Number(item.unit_price) || 0))}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove line item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Discount, Tax & Totals */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="label">Notes</label>
              <textarea rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div>
              <label className="label">Terms & Conditions</label>
              <textarea rows={2} className="input" value={terms} onChange={(e) => setTerms(e.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Discount (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  className="input"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Tax / GST (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  className="input"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(e.target.value)}
                />
              </div>
            </div>

            <dl className="space-y-1.5 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="font-medium">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Discount ({discPct}%)</dt>
                <dd className="font-medium text-emerald-700">- {formatCurrency(discountAmount)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Tax / GST ({taxPct}%)</dt>
                <dd className="font-medium">+ {formatCurrency(taxAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-slate-900">
                <dt>Grand Total</dt>
                <dd>{formatCurrency(total)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : quoteId ? 'Update Quotation' : 'Save & Preview PDF'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
