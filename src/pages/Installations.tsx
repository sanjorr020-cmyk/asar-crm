import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, fmtDateTime } from '../lib/supabase';

type Row = { id: string; status: string; starts_at: string; act_signed_at: string | null; deals: { id: string; number: number; clients: { name: string } | null } | null; crews: { name: string } | null };

const STATUS: Record<string, string> = { scheduled: 'Назначен', in_progress: 'В работе', done: 'Выполнен', cancelled: 'Отменён' };

export default function Installations() {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase
      .from('installations')
      .select('id, status, starts_at, act_signed_at, deals(id, number, clients(name)), crews(name)')
      .is('deleted_at', null)
      .order('starts_at')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as unknown as Row[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Монтажи</h1>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Когда</th><th>Сделка</th><th>Клиент</th><th>Бригада</th><th>Статус</th><th>Акт</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{fmtDateTime(r.starts_at)}</td>
              <td>{r.deals ? <Link to={`/crm/deals/${r.deals.id}`}>#{r.deals.number}</Link> : '—'}</td>
              <td>{r.deals?.clients?.name ?? '—'}</td>
              <td>{r.crews?.name ?? 'Не назначена'}</td>
              <td>{STATUS[r.status] ?? r.status}</td>
              <td>{r.act_signed_at ? 'подписан' : 'нет'}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={6} className="muted">Монтажей пока нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
