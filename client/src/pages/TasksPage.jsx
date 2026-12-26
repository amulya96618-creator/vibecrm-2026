import React, { useEffect, useState } from 'react';
import { Plus, CalendarClock, CheckCircle2, Circle, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { TASK_PRIORITIES, daysFromNowIso, formatDate, isElevatedRole } from '../utils.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Modal } from '../components/Modal.jsx';
import { ConfirmModal } from '../components/ConfirmModal.jsx';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

export function TasksPage({ onToast, onOverdueChange }) {
  const { user, users } = useAuth();
  const elevated = isElevatedRole(user?.role);

  const [filter, setFilter] = useState('all');
  const [tasks, setTasks] = useState([]);
  const [counts, setCounts] = useState({});
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    due_date: daysFromNowIso(1),
    priority: 'Medium',
    lead_id: '',
    assigned_to: '',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function loadTasks() {
    setLoading(true);
    try {
      const data = await api.get(`/tasks?filter=${filter}`);
      setTasks(data.tasks || []);
      setCounts(data.counts || {});
      onOverdueChange?.(Number(data.counts?.overdue || 0));
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [filter]);

  useEffect(() => {
    api.get('/leads').then((d) => setLeads(d.leads || [])).catch(() => {});
  }, []);

  async function toggleComplete(task) {
    const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      await api.put(`/tasks/${task.id}`, { status: nextStatus });
      onToast(nextStatus === 'Completed' ? 'Follow-up marked complete.' : 'Follow-up reopened.');
      loadTasks();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/tasks', {
        ...form,
        lead_id: form.lead_id ? Number(form.lead_id) : null,
        assigned_to: form.assigned_to ? Number(form.assigned_to) : user.id,
      });
      setFormOpen(false);
      setForm({ title: '', description: '', due_date: daysFromNowIso(1), priority: 'Medium', lead_id: '', assigned_to: '' });
      onToast('Follow-up scheduled.');
      loadTasks();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.del(`/tasks/${deleteTarget.id}`);
      onToast('Task deleted.');
      setDeleteTarget(null);
      loadTasks();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Follow-ups & Tasks</h1>
          <p className="text-sm text-slate-500">Never miss a customer callback with priorities, reminders, and an overdue tracker.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> New Follow-up
        </button>
      </div>

      {/* Filter Tabs with Accurate Counts */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = filter === tab.id;
          const count = counts[tab.id === 'all' ? 'total' : tab.id] ?? 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                active
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  active
                    ? 'bg-white/20 text-white'
                    : tab.id === 'overdue' && count > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="card space-y-3 p-5">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No follow-ups in this view"
          description={filter === 'overdue' ? 'Great job — zero overdue follow-ups!' : 'Schedule a follow-up task to stay on top of deals.'}
        />
      ) : (
        <div className="card divide-y divide-slate-100">
          {tasks.map((task) => (
            <div key={task.id} className="flex items-start justify-between gap-4 p-4 transition hover:bg-slate-50">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleComplete(task)}
                  className="mt-0.5 text-slate-400 transition hover:text-emerald-600"
                  aria-label={task.status === 'Completed' ? 'Mark pending' : 'Mark complete'}
                >
                  {task.status === 'Completed' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>
                <div>
                  <p className={`text-sm font-semibold ${task.status === 'Completed' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {task.title}
                  </p>
                  {task.description && <p className="mt-0.5 text-xs text-slate-600">{task.description}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className={task.is_overdue ? 'inline-flex items-center gap-1 font-semibold text-rose-600' : ''}>
                      {task.is_overdue && <AlertTriangle className="h-3.5 w-3.5" />}
                      Due {formatDate(task.due_date)}
                    </span>
                    {task.lead_title && <span>Lead: {task.lead_title}</span>}
                    {task.customer_name && <span>Customer: {task.customer_name}</span>}
                    <span>Owner: {task.assigned_name || 'Unassigned'}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {task.is_overdue && <StatusBadge value="Overdue" />}
                <StatusBadge value={task.priority} />
                <button
                  type="button"
                  onClick={() => setDeleteTarget(task)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Delete follow-up"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Schedule Follow-up">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Task Title *</label>
            <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Call client about quotation approval" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Due Date *</label>
              <input type="date" className="input" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Linked Lead (optional)</label>
              <select className="input" value={form.lead_id} onChange={(e) => setForm({ ...form, lead_id: e.target.value })}>
                <option value="">None</option>
                {leads.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.contact_name})</option>)}
              </select>
            </div>
            {elevated && (
              <div>
                <label className="label">Assign To</label>
                <select className="input" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                  <option value="">Me ({user?.name})</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea rows={2} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Create Task</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete follow-up task?"
        message={`Delete "${deleteTarget?.title}"?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
