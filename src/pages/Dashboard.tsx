import { useEffect, useState } from 'react';
import { supabase, STAGES, money, type StageId } from '../lib/supabase';

type DealRow = { id: string; stage: StageId; lost: boolean; amount_total: number };
type PaymentRow = { deal_id: string; amount: number; paid_at: string };

export default function Dashboard() {
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('deals').select('id, stage, lost, amount_total').is('deleted_at', null),
      supabase.from('payments').select('deal_id, amount, paid_at').is('deleted_at', null),
    ]).then(([d, p]) => {
      const err = d.error ?? p.error;
      if (err) { setError(err.message); return; }
      setDeals((d.data as DealRow[]) ?? []);
      setPayments((p.data as PaymentRow[]) ?? []);
    });
  }, []);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const paidByDeal = new Map<string, number>();
  payments.forEach((p) => paidByDeal.set(p.deal_id, (paidByDeal.get(p.deal_id) ?? 0) + p.amount));

  const revenueMonth = payments.filter((p) => new Date(p.paid_at) >= monthStart).reduce((a, p) => a + p.amount, 0);
  const active = deals.filter((d) => !d.lost && d.stage !== 'closed');
  const closed = deals.filter((d) => !d.lost && d.stage === 'closed');
  const lostCount = deals.filter((d) => d.lost).length;
  const debt = deals
    .filter((d) => !d.lost)
    .reduce((a, d) => a + Math.max(0, d.amount_total - (paidByDeal.get(d.id) ?? 0)), 0);
  const avgCheck = closed.length ? Math.round(closed.reduce((a, d) => a + d.amount_total, 0) / closed.length) : 0;

  const tiles: [string, string][] = [
    ['Выручка за месяц', money(revenueMonth)],
    ['Открытых сделок', String(active.length)],
    ['Закрытых сделок', String(closed.length)],
    ['Долги клиентов', money(debt)],
    ['Средний чек', money(avgCheck)],
    ['Отказов', String(lostCount)],
  ];

  const total = deals.filter((d) => !d.lost).length || 1;

  return (
    <div>
      <h1>Дашборд</h1>
      <div className="muted small">Демо-данные: суммы и клиенты условные, пока не реальные.</div>
      {error && <div className="error">{error}</div>}
      <div className="stats">
        {tiles.map(([t, v]) => (
          <div className="card" key={t}>
            <div className="muted small">{t}</div>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <section className="card">
        <h2>Воронка</h2>
        {STAGES.map((s) => {
          const c = deals.filter((d) => !d.lost && d.stage === s.id).length;
          return (
            <div key={s.id} className="row funnel-row">
              <span className="funnel-label">{s.title}</span>
              <div className="funnel-bar"><div style={{ width: `${(c / total) * 100}%` }} /></div>
              <span className="small">{c}</span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
