import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase, money, fmtDateTime } from '../lib/supabase';
import { loadStages, REQUIRED_LABELS, type Stage } from '../lib/funnels';

type Full = {
  id: string;
  number: number;
  funnel_id: string;
  stage_id: string;
  lost: boolean;
  lost_reason: string | null;
  amount_total: number;
  source: string | null;
  clients: { name: string; phone: string } | null;
  properties: { address: string; district: string | null } | null;
};
type Payment = { id: string; type: string; method: string; amount: number; paid_at: string };
type Measurement = { id: string; status: string; starts_at: string; users: { full_name: string } | null };
type Installation = { id: string; status: string; starts_at: string; crews: { name: string } | null };
type Workshop = { id: string; number: number; status: string; due_date: string | null };

const TABS = ['Сделка', 'Замеры', 'Монтаж', 'Цех'] as const;
type Tab = (typeof TABS)[number];

export default function DealCard() {
  const { id } = useParams();
  const [deal, setDeal] = useState<Full | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [workshop, setWorkshop] = useState<Workshop[]>([]);
  const [tab, setTab] = useState<Tab>('Сделка');
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('kaspi');
  const [newAmount, setNewAmount] = useState('');

  async function load() {
    const { data, error } = await supabase
      .from('deals')
      .select('id, number, funnel_id, stage_id, lost, lost_reason, amount_total, source, clients(name, phone), properties(address, district)')
      .eq('id', id!)
      .single();
    if (error) { setError(error.message); return; }
    const d = data as unknown as Full;
    setDeal(d);
    setStages(await loadStages(d.funnel_id));
    const { data: p } = await supabase.from('payments').select('id, type, method, amount, paid_at').eq('deal_id', id!).is('deleted_at', null).order('paid_at');
    setPayments((p as Payment[]) ?? []);
    const { data: m } = await supabase.from('measurements').select('id, status, starts_at, users(full_name)').eq('deal_id', id!).is('deleted_at', null).order('starts_at');
    setMeasurements((m as unknown as Measurement[]) ?? []);
    const { data: i } = await supabase.from('installations').select('id, status, starts_at, crews(name)').eq('deal_id', id!).is('deleted_at', null).order('starts_at');
    setInstallations((i as unknown as Installation[]) ?? []);
    const { data: w } = await supabase.from('workshop_orders').select('id, number, status, due_date').eq('deal_id', id!).is('deleted_at', null);
    setWorkshop((w as Workshop[]) ?? []);
  }

  useEffect(() => { load(); }, [id]);

  async function setStage(stageId: string) {
    setError(null);
    const { error } = await supabase.from('deals').update({ stage_id: stageId }).eq('id', id!);
    if (error) setError(error.message); else load();
  }

  async function saveAmount(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(newAmount);
    if (!Number.isInteger(n) || n < 0) { setError('Сумма — целое число от 0'); return; }
    const { error } = await supabase.from('deals').update({ amount_total: n }).eq('id', id!);
    if (error) setError(error.message); else { setNewAmount(''); load(); }
  }

  async function addPayment(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!n || n <= 0) return;
    const { error } = await supabase.from('payments').insert({
      deal_id: id!, type: payments.length === 0 ? 'prepayment' : 'balance', method, amount: n,
    });
    if (error) setError(error.message); else { setAmount(''); load(); }
  }

  if (error && !deal) return <div className="error">{error}</div>;
  if (!deal) return <div className="muted">Загрузка…</div>;

  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const balance = deal.amount_total - paid;
  const current = stages.find((s) => s.id === deal.stage_id);
  const idx = stages.findIndex((s) => s.id === deal.stage_id);
  const next = stages[idx + 1];
  const requiredText = (current?.required ?? []).map((r) => REQUIRED_LABELS[r] ?? r).join(', ');

  return (
    <div>
      <Link to="/crm/deals" className="muted">← Сделки</Link>
      <h1>Сделка #{deal.number} · {deal.clients?.name}</h1>
      <div className="muted">{deal.clients?.phone} · {deal.properties?.address}{deal.properties?.district ? ` · ${deal.properties.district}` : ''}</div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'tab active' : 'tab'} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Сделка' && (
        <>
          <div className="stats">
            <div className="card"><div className="muted small">Сумма</div><b>{money(deal.amount_total)}</b></div>
            <div className="card"><div className="muted small">Оплачено</div><b>{money(paid)}</b></div>
            <div className="card"><div className="muted small">Остаток</div><b>{money(balance)}</b></div>
          </div>
          <div className="card">
            <div className="muted small">Этап: {current?.name ?? '—'}{requiredText ? ` · для перехода нужно: ${requiredText}` : ''}</div>
            <div className="row" style={{ marginTop: 8 }}>
              {next && !deal.lost && <button onClick={() => setStage(next.id)}>Далее → {next.name}</button>}
              <select value={deal.stage_id} onChange={(e) => setStage(e.target.value)} aria-label="Этап">
                {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <form className="row" style={{ marginTop: 8 }} onSubmit={saveAmount}>
              <input type="number" min={0} placeholder={`Сумма сделки, ₸ (сейчас ${deal.amount_total})`} value={newAmount} onChange={(e) => setNewAmount(e.target.value)} />
              <button type="submit">Сохранить сумму</button>
              <span className="muted small">Сумму меняет владелец или администратор</span>
            </form>
          </div>
          <div className="card">
            <h2>Оплаты</h2>
            {payments.length === 0 && <div className="muted">Оплат пока нет</div>}
            {payments.map((p) => (
              <div key={p.id} className="row between small">
                <span>{p.type === 'prepayment' ? 'Предоплата' : 'Остаток'} · {p.method}</span>
                <span>{money(p.amount)}</span>
              </div>
            ))}
            <form className="row" onSubmit={addPayment}>
              <input type="number" placeholder="Сумма, ₸" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Способ оплаты">
                <option value="kaspi">Kaspi</option>
                <option value="cash">Наличные</option>
                <option value="installment">Рассрочка</option>
                <option value="transfer">Перевод</option>
              </select>
              <button type="submit">Записать оплату</button>
            </form>
          </div>
        </>
      )}

      {tab === 'Замеры' && (
        <div className="card">
          <h2>Замеры</h2>
          {measurements.length === 0 && <div className="muted">Замеров по сделке нет</div>}
          {measurements.map((m) => (
            <div key={m.id} className="line">
              <span>{fmtDateTime(m.starts_at)} · {m.users?.full_name ?? 'Без замерщика'}</span>
              <span className="muted small">{m.status}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'Монтаж' && (
        <div className="card">
          <h2>Монтаж</h2>
          {installations.length === 0 && <div className="muted">Монтажей по сделке нет</div>}
          {installations.map((i) => (
            <div key={i.id} className="line">
              <span>{fmtDateTime(i.starts_at)} · {i.crews?.name ?? 'Без бригады'}</span>
              <span className="muted small">{i.status}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'Цех' && (
        <div className="card">
          <h2>Заказы в цех</h2>
          {workshop.length === 0 && <div className="muted">Заказов в цех нет</div>}
          {workshop.map((w) => (
            <div key={w.id} className="line">
              <span>Заказ №{w.number}{w.due_date ? ` · срок ${w.due_date}` : ''}</span>
              <span className="muted small">{w.status}</span>
            </div>
          ))}
        </div>
      )}

      {error && <div className="error" role="alert">{error}</div>}
    </div>
  );
}
