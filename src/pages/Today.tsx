import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, daysSince } from '../lib/supabase';

type Row = { id: string; number: number; stage_changed_at: string; clients: { name: string } | null; funnel_stages: { key: string; name: string } | null };
type Task = { id: string; title: string; due_at: string | null };

const CLOSED_KEYS = ['paid', 'lost', 'resolved'];

export default function Today() {
  const [newDeals, setNewDeals] = useState<Row[]>([]);
  const [stuck, setStuck] = useState<Row[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('deals')
      .select('id, number, stage_changed_at, clients(name), funnel_stages(key, name)')
      .is('deleted_at', null)
      .eq('lost', false)
      .order('stage_changed_at')
      .then(({ data, error }) => {
        if (error) { setError(error.message); return; }
        const rows = (data as unknown as Row[]) ?? [];
        setNewDeals(rows.filter((r) => r.funnel_stages?.key === 'new'));
        setStuck(rows.filter((r) => !CLOSED_KEYS.includes(r.funnel_stages?.key ?? '') && daysSince(r.stage_changed_at) >= 7));
      });
    supabase
      .from('tasks')
      .select('id, title, due_at')
      .is('deleted_at', null)
      .eq('status', 'open')
      .order('due_at')
      .then(({ data }) => setTasks((data as Task[]) ?? []));
  }, []);

  return (
    <div>
      <h1>Сегодня</h1>
      {error && <div className="error">{error}</div>}
      <section className="card">
        <h2>Задачи ({tasks.length})</h2>
        {tasks.length === 0 && <div className="muted">Задач нет</div>}
        {tasks.map((t) => (
          <div key={t.id} className="line"><span>{t.title}</span><span className="muted small">{t.due_at ? new Date(t.due_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Almaty' }) : 'без срока'}</span></div>
        ))}
      </section>
      <section className="card">
        <h2>Новые заявки в сделках ({newDeals.length})</h2>
        {newDeals.length === 0 && <div className="muted">Новых заявок нет</div>}
        {newDeals.map((d) => <DealLine key={d.id} d={d} />)}
      </section>
      <section className="card">
        <h2>Зависшие сделки, 7+ дней ({stuck.length})</h2>
        {stuck.length === 0 && <div className="muted">Зависших сделок нет</div>}
        {stuck.map((d) => <DealLine key={d.id} d={d} />)}
      </section>
    </div>
  );
}

function DealLine({ d }: { d: Row }) {
  return (
    <Link to={`/crm/deals/${d.id}`} className="line">
      <span>#{d.number} · {d.clients?.name ?? '—'}</span>
      <span className="muted small">{d.funnel_stages?.name ?? '—'} · {daysSince(d.stage_changed_at)} дн.</span>
    </Link>
  );
}
