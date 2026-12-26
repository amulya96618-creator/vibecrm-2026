export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Quotation', 'Won', 'Lost'];
export const LEAD_SOURCES = ['Website', 'Referral', 'LinkedIn', 'Phone', 'Cold Call', 'Trade Show', 'WhatsApp', 'Other'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const QUOTE_STATUSES = ['Draft', 'Sent', 'Accepted', 'Rejected'];
export const ACTIVITY_TYPES = ['Call', 'Email', 'Meeting', 'WhatsApp', 'Note'];

export function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function daysFromNowIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isElevatedRole(role) {
  return role === 'owner' || role === 'manager';
}
