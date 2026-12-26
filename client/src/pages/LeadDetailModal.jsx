import React, { useEffect, useState } from 'react';
import {
  UserCheck,
  Sparkles,
  FileText,
  CalendarPlus,
  MessageSquarePlus,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  ACTIVITY_TYPES,
  LEAD_STATUSES,
  TASK_PRIORITIES,
  daysFromNowIso,
  formatCurrency,
  formatDate,
  formatDateTime,
  isElevatedRole,
} from '../utils.js';
import { Modal } from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function LeadDetailModal({ leadId, onClose, onChanged, onToast, onOpenQuote }) {
  const { user, users } = useAuth();
  const elevated = isElevatedRole(user?.role);

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');

  // Editable fields
  const [status, setStatus] = useState('New');
  const [ownerId, setOwnerId] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [notes, setNotes] = useState('');

  // Activity form
  const [actType, setActType] = useState('Call');
  const [actSummary, setActSummary] = useState('');
  const [actDetails, setActDetails] = useState('');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(daysFromNowIso(2));
  const [taskPriority, setTaskPriority] = useState('Medium');

  // AI state
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await api.get(`/leads/${leadId}`);
      setDetail(data);
      setStatus(data.lead.status);
      setOwnerId(data.lead.owner_id || '');
      setNextFollowUp(data.lead.next_follow_up || '');
      setNotes(data.lead.notes || '');
    } catch (err) {
      onToast(err.message, 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [leadId]);

  async function saveChanges() {
    try {
      await api.put(`/leads/${leadId}`, {
        status,
        owner_id: elevated ? (ownerId ? Number(ownerId) : null) : undefined,
        next_follow_up: nextFollowUp || null,
        notes,
      });
      onToast('Lead updated.');
      onChanged?.();
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function convertToCustomer() {
    try {
      const res = await api.post(`/leads/${leadId}/convert`, {});
      onToast(res.message);
      onChanged?.();
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function addActivity(e) {
    e.preventDefault();
    try {
      await api.post('/activities', {
        entity_type: 'lead',
        entity_id: leadId,
        lead_id: leadId,
        activity_type: actType,
        summary: actSummary,
        details: actDetails,
      });
      setActSummary('');
      setActDetails('');
      onToast('Interaction logged.');
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function addTask(e) {
    e.preventDefault();
    try {
      await api.post('/tasks', {
        title: taskTitle,
        due_date: taskDue,
        priority: taskPriority,
        lead_id: leadId,
        assigned_to: ownerId ? Number(ownerId) : user.id,
      });
      setTaskTitle('');
      onToast('Follow-up scheduled.');
      onChanged?.();
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function runAi(mode, channel = 'email') {
    setAiLoading(true);
    setAiResult(null);
    setTab('ai');
    try {
      const res =
        mode === 'summary'
          ? await api.post('/ai/summarize-lead', { lead_id: leadId })
          : await api.post('/ai/draft-followup', { lead_id: leadId, channel, tone: 'professional' });
      setAiResult(res);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  }

  async function copyAiText() {
    if (!aiResult?.content) return;
    await navigator.clipboard.writeText(aiResult.content);
    onToast('Copied to clipboard for human review.');
  }

  const lead = detail?.lead;

  return (
    <Modal
      open
      onClose={onClose}
      title={lead ? lead.title : 'Loading lead...'}
      subtitle={lead ? `${lead.contact_name}${lead.company ? ` • ${lead.company}` : ''} • ${formatCurrency(lead.estimated_value)}` : ''}
      size="xl"
    >
      {loading || !lead ? (
        <div className="space-y-3 py-6">
          <div className="h-6 w-1/3 animate-pulse rounded bg-slate-200" />
          <div className="h-32 animate-pulse rounded bg-slate-100" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick Action Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={lead.status} />
              <span className="text-xs font-medium text-slate-600">Source: {lead.source}</span>
              {lead.customer_id && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Customer #{lead.customer_id}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onOpenQuote?.(lead)} className="btn-secondary text-xs">
                <FileText className="h-3.5 w-3.5" /> Create Quote
              </button>
              <button type="button" onClick={() => runAi('summary')} className="btn-secondary text-xs">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> AI Summary
              </button>
              <button type="button" onClick={convertToCustomer} className="btn-primary text-xs">
                <UserCheck className="h-3.5 w-3.5" />
                {lead.customer_id ? 'Verify Customer Link' : 'Convert to Customer'}
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-slate-200">
            {[
              { id: 'overview', label: 'Details & Stage' },
              { id: 'activity', label: `History (${detail.activities.length})` },
              { id: 'tasks', label: `Follow-ups (${detail.tasks.length})` },
              { id: 'ai', label: 'AI Helper' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`border-b-2 px-3 py-2 text-sm font-medium transition ${
                  tab === t.id
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Pipeline Stage</label>
                <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Assigned Owner</label>
                <select
                  className="input"
                  value={ownerId}
                  disabled={!elevated}
                  onChange={(e) => setOwnerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Next Follow-up Date</label>
                <input type="date" className="input" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} />
              </div>
              <div>
                <label className="label">Contact Info</label>
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {lead.email || 'No email'} • {lead.phone || 'No phone'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Notes</label>
                <textarea rows={3} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <div className="flex justify-end sm:col-span-2">
                <button type="button" onClick={saveChanges} className="btn-primary">Save Changes</button>
              </div>

              {detail.quotations.length > 0 && (
                <div className="border-t border-slate-100 pt-3 sm:col-span-2">
                  <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Linked Quotations</p>
                  <div className="space-y-1.5">
                    {detail.quotations.map((q) => (
                      <div key={q.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm">
                        <span className="font-medium text-slate-900">{q.quote_number} — {q.title}</span>
                        <span className="flex items-center gap-2">
                          <StatusBadge value={q.status} />
                          <span className="font-semibold">{formatCurrency(q.total)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'activity' && (
            <div className="space-y-4">
              <form onSubmit={addActivity} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <select className="input" value={actType} onChange={(e) => setActType(e.target.value)}>
                    {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input
                    className="input sm:col-span-2"
                    required
                    placeholder="Summary (e.g., Called regarding quotation)"
                    value={actSummary}
                    onChange={(e) => setActSummary(e.target.value)}
                  />
                </div>
                <textarea
                  rows={2}
                  className="input"
                  placeholder="Optional details..."
                  value={actDetails}
                  onChange={(e) => setActDetails(e.target.value)}
                />
                <div className="flex justify-end">
                  <button type="submit" className="btn-primary text-xs">
                    <MessageSquarePlus className="h-3.5 w-3.5" /> Log Interaction
                  </button>
                </div>
              </form>

              <ul className="divide-y divide-slate-100">
                {detail.activities.map((act) => (
                  <li key={act.id} className="py-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-600">{act.activity_type}</span>
                      <span className="text-slate-400">{formatDateTime(act.created_at)}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{act.summary}</p>
                    {act.details && <p className="mt-0.5 text-sm text-slate-600">{act.details}</p>}
                    <p className="mt-1 text-[11px] text-slate-400">Logged by {act.user_name || 'System'}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-4">
              <form onSubmit={addTask} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                <input
                  className="input sm:col-span-2"
                  required
                  placeholder="Follow-up task title..."
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                />
                <input type="date" className="input" required value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
                <select className="input" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>
                  {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <div className="flex justify-end sm:col-span-4">
                  <button type="submit" className="btn-primary text-xs">
                    <CalendarPlus className="h-3.5 w-3.5" /> Schedule Follow-up
                  </button>
                </div>
              </form>

              <ul className="divide-y divide-slate-100">
                {detail.tasks.length === 0 ? (
                  <p className="py-4 text-sm text-slate-500">No follow-ups scheduled for this lead.</p>
                ) : (
                  detail.tasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className={`font-medium ${task.status === 'Completed' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500">Due {formatDate(task.due_date)} • {task.assigned_name || 'Unassigned'}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <StatusBadge value={task.priority} />
                        <StatusBadge value={task.status} />
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary text-xs" onClick={() => runAi('summary')} disabled={aiLoading}>
                  <Sparkles className="h-3.5 w-3.5" /> Summarise Lead
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => runAi('draft', 'email')} disabled={aiLoading}>
                  Draft Follow-up Email
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => runAi('draft', 'whatsapp')} disabled={aiLoading}>
                  Draft WhatsApp Message
                </button>
              </div>

              {aiLoading && <p className="text-sm text-slate-500">Generating suggestion...</p>}

              {aiResult && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {aiResult.providerLabel}
                    </span>
                    <button type="button" onClick={copyAiText} className="btn-secondary py-1 text-xs">
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">
                    {aiResult.content}
                  </pre>
                  <p className="mt-3 text-[11px] font-medium text-amber-700">
                    Human review required before sending to customer.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
