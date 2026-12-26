import React, { useEffect, useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { api } from '../api.js';
import { ACTIVITY_TYPES, formatCurrency, formatDateTime } from '../utils.js';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function CustomerDetailModal({ customerId, onClose, onChanged, onToast }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [address, setAddress] = useState('');
  const [actType, setActType] = useState('Call');
  const [actSummary, setActSummary] = useState('');
  const [actDetails, setActDetails] = useState('');

  async function load() {
    setLoading(true);
    try {
      const data = await api.get(`/customers/${customerId}`);
      setDetail(data);
      setNotes(data.customer.notes || '');
      setAddress(data.customer.address || '');
    } catch (err) {
      onToast(err.message, 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [customerId]);

  async function saveProfile() {
    try {
      await api.put(`/customers/${customerId}`, { notes, address });
      onToast('Customer notes updated.');
      onChanged?.();
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function logInteraction(e) {
    e.preventDefault();
    try {
      await api.post('/activities', {
        entity_type: 'customer',
        entity_id: customerId,
        customer_id: customerId,
        activity_type: actType,
        summary: actSummary,
        details: actDetails,
      });
      setActSummary('');
      setActDetails('');
      onToast('Interaction saved.');
      onChanged?.();
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  const customer = detail?.customer;

  return (
    <Modal
      open
      onClose={onClose}
      title={customer ? customer.name : 'Customer'}
      subtitle={customer ? `${customer.company || 'Individual'} • ${customer.email || 'No email'} • ${customer.phone || 'No phone'}` : ''}
      size="lg"
    >
      {loading || !customer ? (
        <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Address</label>
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div>
              <label className="label">Account Owner</label>
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                {customer.owner_name || 'Unassigned'}
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Customer Notes</label>
              <textarea rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <button type="button" onClick={saveProfile} className="btn-secondary mt-2 text-xs">
                Save Notes
              </button>
            </div>
          </div>

          {detail.quotations.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-900">Quotations ({detail.quotations.length})</h3>
              <div className="space-y-2">
                {detail.quotations.map((q) => (
                  <div key={q.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <span className="font-medium text-slate-900">{q.quote_number} — {q.title}</span>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={q.status} />
                      <span className="font-bold">{formatCurrency(q.total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-900">Interaction History</h3>
            <form onSubmit={logInteraction} className="mb-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <select className="input" value={actType} onChange={(e) => setActType(e.target.value)}>
                  {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  className="input sm:col-span-2"
                  required
                  placeholder="Interaction summary..."
                  value={actSummary}
                  onChange={(e) => setActSummary(e.target.value)}
                />
              </div>
              <textarea
                rows={2}
                className="input"
                placeholder="Notes or next steps..."
                value={actDetails}
                onChange={(e) => setActDetails(e.target.value)}
              />
              <div className="flex justify-end">
                <button type="submit" className="btn-primary text-xs">
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Add Interaction
                </button>
              </div>
            </form>

            {detail.activities.length === 0 ? (
              <p className="text-sm text-slate-500">No interactions logged yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {detail.activities.map((a) => (
                  <li key={a.id} className="py-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-600">{a.activity_type}</span>
                      <span className="text-slate-400">{formatDateTime(a.created_at)}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{a.summary}</p>
                    {a.details && <p className="text-xs text-slate-600">{a.details}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
