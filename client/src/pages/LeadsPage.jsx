import React, { useEffect, useState } from 'react';
import { Plus, Search, Users, Trash2, Eye, CheckCircle2, Filter } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { LEAD_SOURCES, LEAD_STATUSES, formatCurrency, formatDate, isElevatedRole, daysFromNowIso } from '../utils.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Modal } from '../components/Modal.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';
import { LeadDetailModal } from './LeadDetailModal.jsx';

const BLANK_LEAD = {
  title: '',
  contact_name: '',
  company: '',
  email: '',
  phone: '',
  source: 'Website',
  status: 'New',
  estimated_value: '',
  owner_id: '',
  next_follow_up: daysFromNowIso(2),
  notes: '',
};

export function LeadsPage({ onToast, onOpenQuoteForLead }) {
  const { user, users } = useAuth();
  const elevated = isElevatedRole(user?.role);

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(BLANK_LEAD);
  const [saving, setSaving] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function loadLeads() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (sourceFilter) params.set('source', sourceFilter);
      const data = await api.get(`/leads?${params.toString()}`);
      setLeads(data.leads || []);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadLeads, 200);
    return () => clearTimeout(t);
  }, [search, statusFilter, sourceFilter]);

  function openCreate() {
    setForm({ ...BLANK_LEAD, owner_id: user?.id || '' });
    setFormOpen(true);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/leads', {
        ...form,
        estimated_value: Number(form.estimated_value) || 0,
        owner_id: form.owner_id ? Number(form.owner_id) : user?.id,
      });
      setFormOpen(false);
      onToast('Lead created successfully.');
      loadLeads();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.del(`/leads/${deleteTarget.id}`);
      onToast('Lead deleted.');
      setDeleteTarget(null);
      loadLeads();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lead Management</h1>
          <p className="text-sm text-slate-500">Capture enquiries, assign salespeople, track status, and convert won deals.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> New Lead
        </button>
      </div>

      {/* Filters */}
      <div className="card grid gap-3 p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by title, contact, company, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <select className="input pl-9" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All stages</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <select className="input" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table / Responsive List */}
      {loading ? (
        <div className="card space-y-3 p-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No leads found"
          description="Try clearing your search filters or capture your first sales enquiry."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Capture Lead
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Lead / Contact</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Est. Value</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Follow-up</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {leads.map((lead) => (
                  <tr key={lead.id} className="transition hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="text-left hover:underline"
                      >
                        <p className="font-semibold text-slate-900">{lead.title}</p>
                        <p className="text-xs text-slate-500">
                          {lead.contact_name}{lead.company ? ` • ${lead.company}` : ''}
                        </p>
                      </button>
                      {lead.customer_id && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Converted
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={lead.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{lead.source}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatCurrency(lead.estimated_value)}</td>
                    <td className="px-4 py-3 text-slate-600">{lead.owner_name || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(lead.next_follow_up)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          title="View & manage lead"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(lead)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete lead"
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

      {/* Create Lead Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Capture New Lead" subtitle="Record an inbound enquiry and assign ownership.">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Lead / Opportunity Title *</label>
              <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., CRM Rollout for 20 Reps" />
            </div>
            <div>
              <label className="label">Contact Name *</label>
              <input className="input" required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} placeholder="Full name" />
            </div>
            <div>
              <label className="label">Company</label>
              <input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company name" />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="contact@company.com" />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98000 00000" />
            </div>
            <div>
              <label className="label">Source</label>
              <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Estimated Value (₹)</label>
              <input type="number" min="0" step="any" className="input" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} placeholder="50000" />
            </div>
            <div>
              <label className="label">Next Follow-up Date</label>
              <input type="date" className="input" value={form.next_follow_up} onChange={(e) => setForm({ ...form, next_follow_up: e.target.value })} />
            </div>
            {elevated && (
              <div>
                <label className="label">Assign Owner</label>
                <select className="input" value={form.owner_id} onChange={(e) => setForm({ ...form, owner_id: e.target.value })}>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label">Notes</label>
              <textarea rows={3} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Capture enquiry details, requirements, or budget..." />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Create Lead'}</button>
          </div>
        </form>
      </Modal>

      {/* Lead Detail Modal */}
      {selectedLeadId && (
        <LeadDetailModal
          leadId={selectedLeadId}
          onClose={() => setSelectedLeadId(null)}
          onChanged={loadLeads}
          onToast={onToast}
          onOpenQuote={(lead) => {
            setSelectedLeadId(null);
            onOpenQuoteForLead?.(lead);
          }}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete lead?"
        message={`This will permanently delete "${deleteTarget?.title}" along with its linked activities and follow-up tasks.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
