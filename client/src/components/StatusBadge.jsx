import React from 'react';

const STYLES = {
  // Lead stages
  New: 'bg-sky-50 text-sky-700 border-sky-200',
  Contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Qualified: 'bg-violet-50 text-violet-700 border-violet-200',
  Quotation: 'bg-amber-50 text-amber-700 border-amber-200',
  Won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
  // Priorities
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Urgent: 'bg-rose-100 text-rose-700 border-rose-300',
  // Quotes
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Sent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  // Tasks
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Overdue: 'bg-rose-100 text-rose-700 border-rose-300',
  // Roles
  owner: 'bg-purple-50 text-purple-700 border-purple-200',
  manager: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  salesperson: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function StatusBadge({ value, className = '' }) {
  const style = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize whitespace-nowrap ${style} ${className}`}
    >
      {value}
    </span>
  );
}
