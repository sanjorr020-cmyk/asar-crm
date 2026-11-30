import { useEffect, useState } from 'react';
import { supabase, money, fmtDateTime } from '../lib/supabase';

type Pay = { id: string; type: string; method: string; amount: number; paid_at: string; deals: { number: number } | null };
const TYPE: Record<string, string> = { prepayment: 'Предоплата', balance: 'Остаток', refund: 'Возврат' };
const METHOD: Record<string, string> = { kaspi: 'Kaspi', cash: 'Наличные', installment: 'Рассрочка', transfer: 'Перевод' };

export default function Payments() {
  const [rows, setRows] = useState<Pay[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.from('payments').select('id, type, method, amount, paid_at, deals(number)').is('deleted_at', null).order('paid_at', { ascending: false })
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as unknown as Pay[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Оплаты</h1>
      {error && <div className="error">{error}</div>}
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Дата</th><th>Сделка</th><th>Тип</th><th>Способ</th><th style={{ textAlign: 'right' }}>Сумма</th></tr></thead>
        <tbody>
          {rows.map((p) => <tr key={p.id}><td>{fmtDateTime(p.paid_at)}</td><td>{p.deals ? `#${p.deals.number}` : '—'}</td><td>{TYPE[p.type] ?? p.type}</td><td>{METHOD[p.method] ?? p.method}</td><td style={{ textAlign: 'right' }}>{money(p.amount)}</td></tr>)}
          {rows.length === 0 && <tr><td colSpan={5} className="muted">Оплат пока нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
