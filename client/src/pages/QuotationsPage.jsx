import React, { useEffect, useState } from 'react';
import { Plus, FileText, Printer, Edit3, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { formatCurrency, formatDate } from '../utils.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { QuotationEditorModal } from './QuotationEditorModal.jsx';
import { QuotationPrintModal } from './QuotationPrintModal.jsx';

export function QuotationsPage({ onToast, prefillLead, onClearPrefill }) {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingQuoteId, setEditingQuoteId] = useState(null);
  const [printQuoteId, setPrintQuoteId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const data = await api.get('/quotations');
      setQuotations(data.quotations || []);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (prefillLead) {
      setEditingQuoteId(null);
      setEditorOpen(true);
    }
  }, [prefillLead]);

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.del(`/quotations/${deleteTarget.id}`);
      onToast('Quotation deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quotations</h1>
          <p className="text-sm text-slate-500">Build itemized quotes with discount & tax calculation and export printable PDFs.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingQuoteId(null);
            setEditorOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> New Quotation
        </button>
      </div>

      {loading ? (
        <div className="card space-y-3 p-5">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}
        </div>
      ) : quotations.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No quotations yet"
          description="Create your first quotation with line items, discounts, tax, and printable PDF layout."
          action={
            <button type="button" onClick={() => setEditorOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Create Quotation
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Quote #</th>
                  <th className="px-4 py-3">Title / Client</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {quotations.map((q) => (
                  <tr key={q.id} className="transition hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">{q.quote_number}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{q.title}</p>
                      <p className="text-xs text-slate-500">
                        {q.customer_name || q.lead_contact_name || '—'}
                        {(q.customer_company || q.lead_company) ? ` • ${q.customer_company || q.lead_company}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge value={q.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{q.items_count}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(q.valid_until)}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{formatCurrency(q.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintQuoteId(q.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          title="Preview & Print PDF"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuoteId(q.id);
                            setEditorOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit quotation"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(q)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete quotation"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editorOpen && (
        <QuotationEditorModal
          quoteId={editingQuoteId}
          prefillLead={prefillLead}
          onClose={() => {
            setEditorOpen(false);
            setEditingQuoteId(null);
            onClearPrefill?.();
          }}
          onSaved={(saved) => {
            setEditorOpen(false);
            setEditingQuoteId(null);
            onClearPrefill?.();
            load();
            if (saved?.id) setPrintQuoteId(saved.id);
          }}
          onToast={onToast}
        />
      )}

      {printQuoteId && (
        <QuotationPrintModal
          quoteId={printQuoteId}
          onClose={() => setPrintQuoteId(null)}
          onToast={onToast}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete quotation?"
        message={`Permanently delete quotation ${deleteTarget?.quote_number}?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
