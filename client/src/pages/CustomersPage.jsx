import React, { useEffect, useState } from 'react';
import { Plus, Search, Building2, Eye, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { isElevatedRole } from '../utils.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { Modal } from '../components/Modal.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { CustomerDetailModal } from './CustomerDetailModal.jsx';

export function CustomersPage({ onToast }) {
  const { user } = useAuth();
  const elevated = isElevatedRole(user?.role);

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ name: '', company: '', email: '', phone: '', address: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const data = await api.get(`/customers${qs}`);
      setCustomers(data.customers || []);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [search]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/customers', form);
      setFormOpen(false);
      setForm({ name: '', company: '', email: '', phone: '', address: '', notes: '' });
      onToast('Customer added.');
      load();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.del(`/customers/${deleteTarget.id}`);
      onToast('Customer removed.');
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
          <h1 className="text-2xl font-bold text-slate-900">Customer Records</h1>
          <p className="text-sm text-slate-500">Contact details, notes, linked quotations, and full interaction history.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Customer
        </button>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search customers by name, company, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200" />)}
        </div>
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No customers found"
          description="Convert a Won lead from the pipeline or add a customer directly."
          action={
            <button type="button" onClick={() => setFormOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Customer
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((c) => (
            <div key={c.id} className="card flex flex-col justify-between p-5 transition hover:border-indigo-300 hover:shadow-md">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
                    <p className="text-sm text-slate-500">{c.company || 'Individual account'}</p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    #{c.id}
                  </span>
                </div>
                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <p>{c.email || 'No email on file'}</p>
                  <p>{c.phone || 'No phone on file'}</p>
                  {c.owner_name && <p className="text-slate-500">Owner: {c.owner_name}</p>}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">
                  {c.activities_count || 0} notes • {c.quotations_count || 0} quotes
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </button>
                  {elevated && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(c)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete customer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Add Customer" subtitle="Create a new customer record.">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Full Name *</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Company</label>
              <input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Address</label>
              <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Notes</label>
              <textarea rows={3} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Customer'}</button>
          </div>
        </form>
      </Modal>

      {selectedId && (
        <CustomerDetailModal
          customerId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={load}
          onToast={onToast}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete customer?"
        message={`Are you sure you want to permanently remove "${deleteTarget?.name}"?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
