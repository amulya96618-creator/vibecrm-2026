import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Users,
  TrendingUp,
  AlertCircle,
  CalendarClock,
  IndianRupee,
  Building2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api.js';
import { formatCurrency, formatDate, formatDateTime } from '../utils.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

const STAGE_COLORS = {
  New: '#0284c7',
  Contacted: '#4f46e5',
  Qualified: '#7c3aed',
  Quotation: '#d97706',
  Won: '#059669',
  Lost: '#e11d48',
};

export function DashboardPage({ onNavigate, onOverdueChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res);
      onOverdueChange?.(res.kpis?.overdue_followups || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card border-rose-200 bg-rose-50 p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
        <p className="mt-2 font-semibold text-rose-900">{error}</p>
        <button type="button" onClick={loadDashboard} className="btn-secondary mt-4">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const statCards = [
    {
      label: 'Total Leads',
      value: kpis.total_leads,
      sub: `${kpis.active_leads} active in pipeline`,
      icon: Users,
      accent: 'bg-sky-50 text-sky-600',
      onClick: () => onNavigate('leads'),
    },
    {
      label: 'Conversion Rate',
      value: `${kpis.conversion_rate}%`,
      sub: `${kpis.won_leads} won / ${kpis.lost_leads} lost`,
      icon: TrendingUp,
      accent: 'bg-emerald-50 text-emerald-600',
      onClick: () => onNavigate('pipeline'),
    },
    {
      label: 'Pending Follow-ups',
      value: kpis.pending_followups,
      sub: `${kpis.overdue_followups} overdue • ${kpis.due_today} today`,
      icon: CalendarClock,
      accent: kpis.overdue_followups > 0 ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600',
      onClick: () => onNavigate('tasks'),
    },
    {
      label: 'Won Revenue',
      value: formatCurrency(kpis.won_value),
      sub: `Pipeline: ${formatCurrency(kpis.pipeline_value)}`,
      icon: IndianRupee,
      accent: 'bg-indigo-50 text-indigo-600',
      onClick: () => onNavigate('quotations'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Dashboard</h1>
          <p className="text-sm text-slate-500">Live summary of leads, conversions, follow-ups, and team performance.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadDashboard} className="btn-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button type="button" onClick={() => onNavigate('leads')} className="btn-primary">
            Manage Leads <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ label, value, sub, icon: Icon, accent, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="card flex items-start justify-between p-5 text-left transition hover:border-indigo-300 hover:shadow-md"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
              <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>
            </div>
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
              <Icon className="h-5 w-5" />
            </div>
          </button>
        ))}
      </div>

      {/* Secondary summary bar */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3 px-4 py-3">
          <Building2 className="h-5 w-5 text-indigo-600" />
          <div>
            <p className="text-xs text-slate-500">Active Customers</p>
            <p className="text-lg font-bold text-slate-900">{kpis.total_customers}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 px-4 py-3">
          <AlertCircle className={`h-5 w-5 ${kpis.overdue_followups > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
          <div>
            <p className="text-xs text-slate-500">Overdue Follow-ups</p>
            <p className={`text-lg font-bold ${kpis.overdue_followups > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {kpis.overdue_followups}
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-3 px-4 py-3">
          <IndianRupee className="h-5 w-5 text-purple-600" />
          <div>
            <p className="text-xs text-slate-500">Total Quoted ({kpis.total_quotations})</p>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(kpis.total_quoted_value)}</p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-900">Leads by Pipeline Stage</h2>
          <p className="mb-4 text-xs text-slate-500">Count of opportunities across all 6 stages</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.pipelineStages}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'value' ? [formatCurrency(value), 'Value'] : [value, 'Leads']
                  }
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {data.pipelineStages.map((entry) => (
                    <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] || '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-bold text-slate-900">Sales by Owner</h2>
          <p className="mb-4 text-xs text-slate-500">Won revenue vs active pipeline value per salesperson</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesByOwner}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="owner" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="won_value" name="Won Value" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pipeline_value" name="Active Pipeline" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Overdue follow-ups + Recent activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Overdue & Due Today</h2>
            <button type="button" onClick={() => onNavigate('tasks')} className="text-xs font-semibold text-indigo-600 hover:underline">
              View all tasks
            </button>
          </div>
          {data.overdueTasks.length === 0 ? (
            <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">
              All caught up! No overdue or due-today follow-ups.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.overdueTasks.map((task) => (
                <li key={task.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{task.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {task.lead_title || task.customer_name || 'General'} • {task.assigned_name || 'Unassigned'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge value={task.is_overdue ? 'Overdue' : 'Today'} />
                    <span className="text-[11px] text-slate-500">{formatDate(task.due_date)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">Recent Activity</h2>
          {data.recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500">No interactions recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentActivities.map((act) => (
                <li key={act.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600">{act.activity_type}</span>
                    <span className="text-[11px] text-slate-400">{formatDateTime(act.created_at)}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{act.summary}</p>
                  <p className="text-xs text-slate-500">
                    {act.user_name || 'System'} • {act.lead_title || act.customer_name || 'Record'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
