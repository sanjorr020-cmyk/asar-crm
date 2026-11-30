import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import Login from './pages/Login';
import Today from './pages/Today';
import Leads from './pages/Leads';
import Deals from './pages/Deals';
import DealCard from './pages/DealCard';
import Measurements from './pages/Measurements';
import Installations from './pages/Installations';
import Calendar from './pages/Calendar';
import Clients from './pages/Clients';
import Companies from './pages/Companies';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

const OWNER_ROLES = ['owner', 'admin'];

// Меню по ролям: отчёты и настройки только у владельца и администратора
const MENU: { to: string; label: string; roles?: string[] }[] = [
  { to: '/today', label: 'Сегодня' },
  { to: '/leads', label: 'Лиды' },
  { to: '/deals', label: 'Сделки' },
  { to: '/measurements', label: 'Замеры' },
  { to: '/installations', label: 'Монтажи' },
  { to: '/calendar', label: 'Календарь' },
  { to: '/clients', label: 'Контакты' },
  { to: '/companies', label: 'Компании' },
  { to: '/reports', label: 'Отчёты', roles: OWNER_ROLES },
  { to: '/settings', label: 'Настройки', roles: OWNER_ROLES },
];

function OwnerOnly({ role, children }: { role: string | null; children: React.ReactNode }) {
  if (role === null) return <div className="muted">Загрузка…</div>;
  return OWNER_ROLES.includes(role) ? <>{children}</> : <Navigate to="/today" replace />;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  // Автовыход после 15 минут бездействия
  useEffect(() => {
    if (!session) return;
    const LIMIT = 15 * 60 * 1000;
    let timer = window.setTimeout(() => supabase.auth.signOut(), LIMIT);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => supabase.auth.signOut(), LIMIT);
    };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [session]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRole(null); return; }
    supabase.rpc('current_role_name').then(({ data }) => setRole((data as string) ?? 'none'));
  }, [session]);

  if (!ready) return <div className="center muted">Загрузка…</div>;
  if (!session) return <Login />;

  const visible = MENU.filter((m) => !m.roles || (role !== null && m.roles.includes(role)));

  return (
    <div className="layout">
      <nav className="sidebar">
        <div className="brand">Asar CRM</div>
        {visible.map((m) => <NavLink key={m.to} to={m.to}>{m.label}</NavLink>)}
        <button className="ghost logout" onClick={() => supabase.auth.signOut()}>Выйти</button>
      </nav>
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<Today />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealCard />} />
          <Route path="/measurements" element={<Measurements />} />
          <Route path="/installations" element={<Installations />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/reports" element={<OwnerOnly role={role}><Reports /></OwnerOnly>} />
          <Route path="/settings" element={<OwnerOnly role={role}><Settings /></OwnerOnly>} />
          <Route path="*" element={<div className="muted">Страница не найдена</div>} />
        </Routes>
      </main>
    </div>
  );
}
