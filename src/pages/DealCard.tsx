import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase, STAGES, money, stageTitle, type StageId } from '../lib/supabase';

type Full = {
  id: string;
  number: number;
  stage: StageId;
  lost: boolean;
  lost_reason: string | null;
  amount_total: number;
  source: string | null;
  clients: { name: string; phone: string } | null;
  properties: { address: string; district: string | null } | null;
};

type Payment = { id: string; type: string; method: string; amount: number; paid_at: string };

export default function DealCard() {
  const { id } = useParams();
  const [deal, setDeal] = useState<Full | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('kaspi');
  const [newAmount, setNewAmount] = useState('');

  async function load() {
    const { data, error } = await supabase
      .from('deals')
      .select('id, number, stage, lost, lost_reason, amount_total, source, clients(name, phone), properties(address, district)')
      .eq('id', id!)
      .single();
    if (error) { setError(error.message); return; }
    setDeal(data as unknown as Full);
    const { data: p } = await supabase
      .from('payments')
      .select('id, type, method, amount, paid_at')
      .eq('deal_id', id!)
      .is('deleted_at', null)
      .order('paid_at');
    setPayments((p as Payment[]) ?? []);
  }

  useEffect(() => { load(); }, [id]);

  async function setStage(stage: StageId) {
    const { error } = await supabase.from('deals').update({ stage, stage_changed_at: new Date().toISOString() }).eq('id', id!);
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
  const idx = STAGES.findIndex((s) => s.id === deal.stage);
  const next = STAGES[idx + 1];

  return (
    <div>
      <Link to="/deals" className="muted">← Сделки</Link>
      <h1>Сделка #{deal.number} · {deal.clients?.name}</h1>
      <div className="muted">{deal.clients?.phone} · {deal.properties?.address} {deal.properties?.district ? `· ${deal.properties.district}` : ''}</div>
      <div className="stats">
        <div className="card"><div className="muted small">Сумма</div><b>{money(deal.amount_total)}</b></div>
        <div className="card"><div className="muted small">Оплачено</div><b>{money(paid)}</b></div>
        <div className="card"><div className="muted small">Остаток</div><b>{money(balance)}</b></div>
      </div>
      <div className="card">
        <div className="muted small">Этап: {stageTitle(deal.stage)}</div>
        <form className="row" onSubmit={saveAmount}>
          <input type="number" min={0} placeholder={`Сумма сделки, ₸ (сейчас ${deal.amount_total})`} value={newAmount} onChange={(e) => setNewAmount(e.target.value)} />
          <button type="submit">Сохранить сумму</button>
          <span className="muted small">Сумму меняет владелец или администратор</span>
        </form>
        {next && !deal.lost && <button onClick={() => setStage(next.id)}>Далее → {next.title}</button>}
        <select value={deal.stage} onChange={(e) => setStage(e.target.value as StageId)}>
          {STAGES.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </div>
      <div className="card">
        <h2>Платежи</h2>
        {payments.length === 0 && <div className="muted">Оплат пока нет</div>}
        {payments.map((p) => (
          <div key={p.id} className="row between small">
            <span>{p.type === 'prepayment' ? 'Предоплата' : 'Остаток'} · {p.method}</span>
            <span>{money(p.amount)}</span>
          </div>
        ))}
        <form className="row" onSubmit={addPayment}>
          <input type="number" placeholder="Сумма, ₸" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="kaspi">Kaspi</option>
            <option value="cash">Наличные</option>
            <option value="installment">Рассрочка</option>
            <option value="transfer">Перевод</option>
          </select>
          <button type="submit">Записать оплату</button>
        </form>
      </div>
      {error && <div className="error">{error}</div>}
    </div>
  );
}
