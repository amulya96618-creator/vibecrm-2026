import React, { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, CheckCircle2 } from 'lucide-react';
import { api } from '../api.js';
import { LEAD_STATUSES, formatCurrency } from '../utils.js';
import { LeadDetailModal } from './LeadDetailModal.jsx';

const STAGE_ACCENTS = {
  New: 'border-t-sky-500',
  Contacted: 'border-t-indigo-500',
  Qualified: 'border-t-violet-500',
  Quotation: 'border-t-amber-500',
  Won: 'border-t-emerald-500',
  Lost: 'border-t-rose-500',
};

export function PipelinePage({ onToast, onOpenQuoteForLead }) {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draggingId, setDraggingId] = useState(null);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const data = await api.get('/leads');
      setLeads(data.leads || []);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function moveLead(leadId, newStatus) {
    const target = leads.find((l) => l.id === leadId);
    if (!target || target.status === newStatus) return;

    // Optimistic update
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
    try {
      await api.put(`/leads/${leadId}`, { status: newStatus });
      if (newStatus === 'Won') {
        const res = await api.post(`/leads/${leadId}/convert`, {});
        onToast(`Moved to Won • ${res.message}`);
      } else {
        onToast(`Moved "${target.title}" to ${newStatus}.`);
      }
      load();
    } catch (err) {
      onToast(err.message, 'error');
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Pipeline</h1>
          <p className="text-sm text-slate-500">
            Drag and drop deals or use stage selectors. Moving a deal to <strong>Won</strong> automatically converts it to a customer without duplicates.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-secondary">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {LEAD_STATUSES.map((stage) => {
          const items = leads.filter((l) => l.status === stage);
          const stageValue = items.reduce((sum, l) => sum + Number(l.estimated_value || 0), 0);

          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingId) {
                  moveLead(draggingId, stage);
                  setDraggingId(null);
                }
              }}
              className={`flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 border-t-4 bg-slate-100/70 p-3 ${STAGE_ACCENTS[stage]}`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{stage}</h2>
                  <p className="text-xs font-medium text-slate-500">{formatCurrency(stageValue)}</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 shadow-sm">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-white/50 px-3 py-6 text-center text-xs text-slate-400">
                    Drop leads here
                  </p>
                ) : (
                  items.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggingId(lead.id)}
                      className="cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:border-indigo-300 hover:shadow active:cursor-grabbing"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="w-full text-left"
                      >
                        <p className="text-sm font-semibold text-slate-900 hover:text-indigo-600">{lead.title}</p>
                        <p className="text-xs text-slate-500">
                          {lead.contact_name}{lead.company ? ` • ${lead.company}` : ''}
                        </p>
                      </button>

                      <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">{formatCurrency(lead.estimated_value)}</span>
                        <span className="text-slate-500">{lead.owner_name?.split(' ')[0] || 'Unassigned'}</span>
                      </div>

                      {lead.customer_id && (
                        <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Customer linked
                        </p>
                      )}

                      <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2">
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <select
                          aria-label={`Move ${lead.title} to stage`}
                          className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
                          value={lead.status}
                          onChange={(e) => moveLead(lead.id, e.target.value)}
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedLeadId && (
        <LeadDetailModal
          leadId={selectedLeadId}
          onClose={() => setSelectedLeadId(null)}
          onChanged={load}
          onToast={onToast}
          onOpenQuote={(lead) => {
            setSelectedLeadId(null);
            onOpenQuoteForLead?.(lead);
          }}
        />
      )}
    </div>
  );
}
