import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { api } from '../api.js';
import { formatCurrency, formatDate } from '../utils.js';
import { Modal } from '../components/Modal.jsx';
import { BrandLogo } from '../components/BrandLogo.jsx';

export function QuotationPrintModal({ quoteId, onClose, onToast }) {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/quotations/${quoteId}`)
      .then((res) => setQuote(res.quotation))
      .catch((err) => {
        onToast(err.message, 'error');
        onClose();
      })
      .finally(() => setLoading(false));
  }, [quoteId]);

  return (
    <Modal
      open
      onClose={onClose}
      title={quote ? `Quotation ${quote.quote_number}` : 'Quotation Preview'}
      subtitle="Use Print / Save as PDF to export a formatted copy."
      size="lg"
    >
      {loading || !quote ? (
        <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="space-y-6">
          <div className="no-print flex justify-end">
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
              <div className="flex items-start gap-3">
                <BrandLogo size={40} />
                <div>
                  <p className="text-xl font-extrabold text-teal-700">VibeCRM Solutions</p>
                  <p className="text-xs text-slate-500">Demo Company • Fictional Data Only</p>
                  <p className="mt-1 text-xs text-slate-500">sales@vibecrm.example</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Quotation</p>
                <p className="text-xl font-bold text-slate-900">{quote.quote_number}</p>
                <p className="text-xs text-slate-500">Date: {formatDate(quote.created_at)}</p>
                {quote.valid_until && <p className="text-xs text-slate-500">Valid until: {formatDate(quote.valid_until)}</p>}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Prepared For</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {quote.customer_name || quote.lead_contact_name || 'Valued Client'}
                </p>
                <p className="text-xs text-slate-600">{quote.customer_company || quote.lead_company || ''}</p>
                <p className="text-xs text-slate-600">{quote.customer_email || quote.lead_email || ''}</p>
                <p className="text-xs text-slate-600">{quote.customer_phone || quote.lead_phone || ''}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Proposal Title</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{quote.title}</p>
                <p className="text-xs text-slate-600">Status: {quote.status}</p>
                <p className="text-xs text-slate-600">Prepared by: {quote.created_by_name || 'Sales Team'}</p>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-slate-900 text-left text-xs uppercase tracking-wide text-slate-600">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Item Description</th>
                    <th className="py-2 pr-3 text-right">Qty</th>
                    <th className="py-2 pr-3 text-right">Unit Price</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {quote.items.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="py-2.5 pr-3 text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{item.description}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">{item.quantity}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-700">{formatCurrency(item.unit_price)}</td>
                      <td className="py-2.5 text-right font-semibold text-slate-900">{formatCurrency(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end">
              <dl className="w-full max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <dt>Subtotal</dt>
                  <dd>{formatCurrency(quote.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Discount ({quote.discount_percent}%)</dt>
                  <dd>- {formatCurrency(quote.discount_amount)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Tax / GST ({quote.tax_percent}%)</dt>
                  <dd>+ {formatCurrency(quote.tax_amount)}</dd>
                </div>
                <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-extrabold text-slate-900">
                  <dt>Grand Total</dt>
                  <dd>{formatCurrency(quote.total)}</dd>
                </div>
              </dl>
            </div>

            {(quote.notes || quote.terms) && (
              <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600">
                {quote.notes && (
                  <p><strong className="text-slate-800">Notes:</strong> {quote.notes}</p>
                )}
                {quote.terms && (
                  <p><strong className="text-slate-800">Terms:</strong> {quote.terms}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
