import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Order = { id: string; number: number; status: string; due_date: string | null; deals: { number: number } | null };
const STATUS: Record<string, string> = { created: 'Создан', in_progress: 'В работе', ready: 'Готов', issued: 'Выдан' };

export default function Workshop() {
  const [rows, setRows] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.from('workshop_orders').select('id, number, status, due_date, deals(number)').is('deleted_at', null).order('number')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as unknown as Order[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Цех</h1>
      <div className="muted small">Заказы в цех по смете. Склад и раскрой — в следующих частях.</div>
      {error && <div className="error">{error}</div>}
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Заказ</th><th>Сделка</th><th>Срок</th><th>Статус</th></tr></thead>
        <tbody>
          {rows.map((o) => <tr key={o.id}><td>№{o.number}</td><td>{o.deals ? `#${o.deals.number}` : '—'}</td><td>{o.due_date ?? '—'}</td><td>{STATUS[o.status] ?? o.status}</td></tr>)}
          {rows.length === 0 && <tr><td colSpan={4} className="muted">Заказов в цех нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
