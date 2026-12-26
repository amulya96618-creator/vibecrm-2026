import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Kanban, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { role: 'Business Owner', email: 'owner@democrm.local', password: 'Owner@123', badge: 'Full access' },
  { role: 'Sales Manager', email: 'manager@democrm.local', password: 'Manager@123', badge: 'Team & reassign' },
  { role: 'Salesperson', email: 'priya@democrm.local', password: 'Sales@123', badge: 'Own leads' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('owner@democrm.local');
  const [password, setPassword] = useState('Owner@123');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, phone });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(acc) {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-800 to-purple-900 p-8 text-white lg:w-[46%] lg:p-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-base font-extrabold backdrop-blur">
              VC
            </div>
            <div>
              <p className="text-lg font-bold leading-tight">VibeCRM</p>
              <p className="text-xs text-indigo-200">Vibeathon E2E 2026 • Demo Edition</p>
            </div>
          </div>

          <h1 className="mt-10 text-3xl font-extrabold leading-tight sm:text-4xl">
            Stop losing sales enquiries across spreadsheets & chats.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-indigo-100">
            Track leads, follow-ups, pipeline stages, quotations, and customer records in one responsive workspace with built-in AI assistance.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              { icon: Kanban, text: '6-stage sales pipeline' },
              { icon: FileText, text: 'Tax-ready printable PDF quotes' },
              { icon: ShieldCheck, text: 'Role-based access & hashed auth' },
              { icon: Sparkles, text: 'AI lead summaries & drafts' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 rounded-lg bg-white/10 px-3.5 py-2.5 text-sm font-medium">
                <Icon className="h-4 w-4 text-indigo-200" />
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="mt-10 text-xs text-indigo-200/80">
          All accounts and records use fictional synthetic demo data only.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">
              {mode === 'login' ? 'Sign in to VibeCRM' : 'Create salesperson account'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'login'
                ? 'Use a demo role below or enter your credentials.'
                : 'New accounts are assigned the Salesperson role by default.'}
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label" htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    className="input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Kiran Patel"
                  />
                </div>
              )}

              <div>
                <label className="label" htmlFor="auth-email">Email address</label>
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                />
              </div>

              <div>
                <label className="label" htmlFor="auth-password">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  className="input"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="label" htmlFor="auth-phone">Phone (optional)</label>
                  <input
                    id="auth-phone"
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                  />
                </div>
              )}

              <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
                {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <p className="mt-4 text-center text-sm text-slate-600">
              {mode === 'login' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    className="font-semibold text-indigo-600 hover:underline"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                  >
                    Create account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="font-semibold text-indigo-600 hover:underline"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          </div>

          {mode === 'login' && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick-fill demo accounts
              </p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/50"
                  >
                    <span>
                      <span className="font-semibold text-slate-900">{acc.role}</span>
                      <span className="ml-2 text-slate-500">{acc.email}</span>
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                      {acc.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
