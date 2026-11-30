import { useEffect, useState } from 'react';
import { supabase, money } from '../lib/supabase';

type Stage = { id: string; funnel_id: string; name: string };
type DealRow = { id: string; stage_id: string; funnel_id: string; lost: boolean; lost_reason: string | null; amount_total: number };
type PaymentRow = { deal_id: string; amount: number; paid_at: string };

export default function Reports() {
  const [stages, setStages] = useState<Stage[]>([]);
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('funnel_stages').select('id, funnel_id, name').is('deleted_at', null).order('sort'),
      supabase.from('deals').select('id, stage_id, funnel_id, lost, lost_reason, amount_total').is('deleted_at', null),
      supabase.from('payments').select('deal_id, amount, paid_at').is('deleted_at', null),
    ]).then(([s, d, p]) => {
      const err = s.error ?? d.error ?? p.error;
      if (err) { setError(err.message); return; }
      setStages((s.data as Stage[]) ?? []);
      setDeals((d.data as DealRow[]) ?? []);
      setPayments((p.data as PaymentRow[]) ?? []);
    });
  }, []);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const paidByDeal = new Map<string, number>();
  payments.forEach((p) => paidByDeal.set(p.deal_id, (paidByDeal.get(p.deal_id) ?? 0) + p.amount));

  const open = deals.filter((d) => !d.lost);
  const closedStageNames = stages.filter((s) => s.name === 'Оплачено полностью' || s.name === 'Решено' || s.name === 'Договор');
  const closed = open.filter((d) => closedStageNames.some((s) => s.id === d.stage_id));
  const lost = deals.filter((d) => d.lost);
  const revenueMonth = payments.filter((p) => new Date(p.paid_at) >= monthStart).reduce((a, p) => a + p.amount, 0);
  const debt = open.reduce((a, d) => a + Math.max(0, d.amount_total - (paidByDeal.get(d.id) ?? 0)), 0);
  const avgCheck = closed.length ? Math.round(closed.reduce((a, d) => a + d.amount_total, 0) / closed.length) : 0;

  const tiles: [string, string][] = [
    ['Выручка за месяц', money(revenueMonth)],
    ['Открытых сделок', String(open.length - closed.length)],
    ['Закрытых сделок', String(closed.length)],
    ['Долги клиентов', money(debt)],
    ['Средний чек', money(avgCheck)],
    ['Отказов', String(lost.length)],
  ];

  const reasons = new Map<string, number>();
  lost.forEach((d) => reasons.set(d.lost_reason ?? 'не указана', (reasons.get(d.lost_reason ?? 'не указана') ?? 0) + 1));

  const total = open.length || 1;

  return (
    <div>
      <h1>Отчёты</h1>
      <div className="muted small">Демо-данные: суммы и клиенты условные, пока не реальные.</div>
      {error && <div className="error">{error}</div>}
      <div className="stats">
        {tiles.map(([t, v]) => (
          <div className="card" key={t}><div className="muted small">{t}</div><b>{v}</b></div>
        ))}
      </div>
      <section className="card">
        <h2>Воронка «Продажа»: сделки по этапам</h2>
        {stages.filter((s) => s.name !== 'Отказ').map((s) => {
          const c = open.filter((d) => d.stage_id === s.id).length;
          return (
            <div key={s.id} className="row funnel-row">
              <span className="funnel-label">{s.name}</span>
              <div className="funnel-bar"><div style={{ width: `${(c / total) * 100}%` }} /></div>
              <span className="small">{c}</span>
            </div>
          );
        })}
      </section>
      <section className="card">
        <h2>Причины отказа</h2>
        {reasons.size === 0 && <div className="muted">Отказов пока нет</div>}
        {[...reasons.entries()].map(([r, n]) => (
          <div key={r} className="line"><span>{r}</span><span className="small">{n}</span></div>
        ))}
      </section>
    </div>
  );
}
