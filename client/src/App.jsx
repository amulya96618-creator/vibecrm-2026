import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { Layout } from './components/Layout.jsx';
import { Toast } from './components/Toast.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LeadsPage } from './pages/LeadsPage.jsx';
import { PipelinePage } from './pages/PipelinePage.jsx';
import { CustomersPage } from './pages/CustomersPage.jsx';
import { TasksPage } from './pages/TasksPage.jsx';
import { QuotationsPage } from './pages/QuotationsPage.jsx';
import { AiHelperPage } from './pages/AiHelperPage.jsx';

export default function App() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState('dashboard');
  const [overdueCount, setOverdueCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [prefillQuoteLead, setPrefillQuoteLead] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading VibeCRM...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  function handleOpenQuoteForLead(lead) {
    setPrefillQuoteLead(lead);
    setActivePage('quotations');
  }

  return (
    <Layout activePage={activePage} onNavigate={setActivePage} overdueCount={overdueCount}>
      {activePage === 'dashboard' && (
        <DashboardPage onNavigate={setActivePage} onOverdueChange={setOverdueCount} />
      )}
      {activePage === 'leads' && (
        <LeadsPage onToast={showToast} onOpenQuoteForLead={handleOpenQuoteForLead} />
      )}
      {activePage === 'pipeline' && (
        <PipelinePage onToast={showToast} onOpenQuoteForLead={handleOpenQuoteForLead} />
      )}
      {activePage === 'customers' && <CustomersPage onToast={showToast} />}
      {activePage === 'tasks' && (
        <TasksPage onToast={showToast} onOverdueChange={setOverdueCount} />
      )}
      {activePage === 'quotations' && (
        <QuotationsPage
          onToast={showToast}
          prefillLead={prefillQuoteLead}
          onClearPrefill={() => setPrefillQuoteLead(null)}
        />
      )}
      {activePage === 'ai' && <AiHelperPage onToast={showToast} />}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </Layout>
  );
}
