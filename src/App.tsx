import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import Login from './pages/Login';
import Deals from './pages/Deals';
import DealCard from './pages/DealCard';
import Clients from './pages/Clients';
import Today from './pages/Today';
import Dashboard from './pages/Dashboard';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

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

  if (!ready) return <div className="center muted">Загрузка…</div>;
  if (!session) return <Login />;

  return (
    <div className="layout">
      <nav className="sidebar">
        <div className="brand">Asar CRM</div>
        <NavLink to="/today">Сегодня</NavLink>
        <NavLink to="/dashboard">Дашборд</NavLink>
        <NavLink to="/deals">Сделки</NavLink>
        <NavLink to="/clients">Клиенты</NavLink>
        <button className="ghost logout" onClick={() => supabase.auth.signOut()}>Выйти</button>
      </nav>
      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<Today />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealCard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="*" element={<div className="muted">Страница не найдена</div>} />
        </Routes>
      </main>
    </div>
  );
}
