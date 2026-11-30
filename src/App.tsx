import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import Login from './pages/Login';
import Today from './pages/Today';
import Leads from './pages/Leads';
import Deals from './pages/Deals';
import DealCard from './pages/DealCard';
import Measurements from './pages/Measurements';
import Installations from './pages/Installations';
import Workshop from './pages/Workshop';
import Clients from './pages/Clients';
import Companies from './pages/Companies';
import Payments from './pages/Payments';
import Catalog from './pages/Catalog';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Calendar from './pages/Calendar';
import Tasks from './pages/Tasks';
import Chats from './pages/Chats';
import Rail, { modules } from './components/Rail';
import CrmLayout from './layouts/CrmLayout';

const OWNER_ROLES = ['owner', 'admin'];

function OwnerOnly({ role, children }: { role: string | null; children: React.ReactNode }) {
  if (role === null) return <div className="muted">Загрузка…</div>;
  return OWNER_ROLES.includes(role) ? <>{children}</> : <Navigate to="/crm/start" replace />;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [counts, setCounts] = useState({ leads: 0, overdue: 0 });

  // Автовыход после 15 минут бездействия
  useEffect(() => {
    if (!session) return;
    const LIMIT = 15 * 60 * 1000;
    let timer = window.setTimeout(() => supabase.auth.signOut(), LIMIT);
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(() => supabase.auth.signOut(), LIMIT); };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => { window.clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)); };
  }, [session]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRole(null); return; }
    supabase.rpc('current_role_name').then(({ data }) => setRole((data as string) ?? 'none'));
    // Счётчики на панели: новые лиды и просроченные задачи
    Promise.all([
      supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'new').is('deleted_at', null),
      supabase.from('tasks').select('id', { count: 'exact', head: true }).eq('status', 'open').lt('due_at', new Date().toISOString()).is('deleted_at', null),
    ]).then(([l, t]) => setCounts({ leads: l.count ?? 0, overdue: t.count ?? 0 }));
  }, [session]);

  if (!ready) return <div className="center muted">Загрузка…</div>;
  if (!session) return <Login />;

  const items = modules(counts).filter((m) => !m.roles || (role !== null && m.roles.includes(role)));

  return (
    <div className="app">
      <Rail items={items} />
      <main className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/crm/start" replace />} />
          <Route path="/crm" element={<CrmLayout role={role} />}>
            <Route index element={<Navigate to="start" replace />} />
            <Route path="start" element={<Today />} />
            <Route path="leads" element={<Leads />} />
            <Route path="deals" element={<Deals />} />
            <Route path="deals/:id" element={<DealCard />} />
            <Route path="measurements" element={<Measurements />} />
            <Route path="installations" element={<Installations />} />
            <Route path="workshop" element={<Workshop />} />
            <Route path="clients" element={<Clients />} />
            <Route path="companies" element={<Companies />} />
            <Route path="payments" element={<Payments />} />
            <Route path="catalog" element={<Catalog />} />
            <Route path="analytics" element={<OwnerOnly role={role}><Reports /></OwnerOnly>} />
          </Route>
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/reports" element={<OwnerOnly role={role}><Reports /></OwnerOnly>} />
          <Route path="/settings" element={<OwnerOnly role={role}><Settings /></OwnerOnly>} />
          <Route path="*" element={<div className="muted">Страница не найдена</div>} />
        </Routes>
      </main>
    </div>
  );
}
