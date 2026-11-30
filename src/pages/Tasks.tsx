import { useEffect, useState } from 'react';
import { supabase, fmtDateTime } from '../lib/supabase';

type Task = { id: string; title: string; due_at: string | null; status: string; deals: { id: string; number: number } | null };

export default function Tasks() {
  const [rows, setRows] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.from('tasks').select('id, title, due_at, status, deals(id, number)').is('deleted_at', null).order('due_at')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as unknown as Task[]) ?? []); });
  }, []);
  const now = Date.now();
  return (
    <div>
      <h1>Задачи</h1>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Задача</th><th>Срок</th><th>Сделка</th><th>Статус</th></tr></thead>
        <tbody>
          {rows.map((t) => {
            const overdue = t.status === 'open' && t.due_at && new Date(t.due_at).getTime() < now;
            return (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td className={overdue ? 'overdue' : ''} style={overdue ? { color: 'var(--danger)', fontWeight: 600 } : undefined}>{t.due_at ? fmtDateTime(t.due_at) : 'без срока'}</td>
                <td>{t.deals ? <a href={`/crm/deals/${t.deals.id}`}>#{t.deals.number}</a> : '—'}</td>
                <td>{t.status === 'open' ? (overdue ? 'просрочена' : 'открыта') : 'выполнена'}</td>
              </tr>
            );
          })}
          {rows.length === 0 && <tr><td colSpan={4} className="muted">Задач пока нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
