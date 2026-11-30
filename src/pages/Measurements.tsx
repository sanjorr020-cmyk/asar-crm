import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, fmtDateTime } from '../lib/supabase';

type Row = { id: string; status: string; starts_at: string; deals: { id: string; number: number; clients: { name: string } | null } | null; users: { full_name: string } | null };

const STATUS: Record<string, string> = { scheduled: 'Назначен', en_route: 'В пути', done: 'Проведён', cancelled: 'Отменён' };

export default function Measurements() {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase
      .from('measurements')
      .select('id, status, starts_at, deals(id, number, clients(name)), users(full_name)')
      .is('deleted_at', null)
      .order('starts_at')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as unknown as Row[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Замеры</h1>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Когда</th><th>Сделка</th><th>Клиент</th><th>Замерщик</th><th>Статус</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{fmtDateTime(r.starts_at)}</td>
              <td>{r.deals ? <Link to={`/crm/deals/${r.deals.id}`}>#{r.deals.number}</Link> : '—'}</td>
              <td>{r.deals?.clients?.name ?? '—'}</td>
              <td>{r.users?.full_name ?? 'Не назначен'}</td>
              <td>{STATUS[r.status] ?? r.status}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="muted">Замеров пока нет. Назначьте замер из карточки сделки.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
