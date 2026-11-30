import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, money, daysSince } from '../lib/supabase';
import { loadFunnels, loadStages, type Funnel, type Stage } from '../lib/funnels';

type Deal = {
  id: string;
  number: number;
  stage_id: string;
  lost: boolean;
  amount_total: number;
  stage_changed_at: string;
  clients: { name: string; phone: string } | null;
  properties: { address: string } | null;
};

export default function Deals() {
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [funnelId, setFunnelId] = useState<string>('');
  const [stages, setStages] = useState<Stage[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    loadFunnels()
      .then((f) => { setFunnels(f); if (f[0]) setFunnelId(f[0].id); })
      .catch((e) => setError(e.message));
  }, []);

  async function load(fid = funnelId) {
    if (!fid) return;
    setLoading(true);
    setError(null);
    try {
      setStages(await loadStages(fid));
      const { data, error } = await supabase
        .from('deals')
        .select('id, number, stage_id, lost, amount_total, stage_changed_at, clients(name, phone), properties(address)')
        .eq('funnel_id', fid)
        .is('deleted_at', null)
        .order('stage_changed_at', { ascending: false });
      if (error) throw error;
      setDeals((data as unknown as Deal[]) ?? []);
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }

  useEffect(() => { load(funnelId); }, [funnelId]);

  async function moveTo(stageId: string) {
    if (!dragId) return;
    const prev = deals;
    const now = new Date().toISOString();
    setDeals(deals.map((d) => (d.id === dragId ? { ...d, stage_id: stageId, stage_changed_at: now } : d)));
    const { error } = await supabase.from('deals').update({ stage_id: stageId }).eq('id', dragId);
    if (error) { setDeals(prev); setError(error.message); }
    setDragId(null);
  }

  return (
    <div>
      <div className="row between">
        <h1>Сделки</h1>
        <div className="row">
          <select value={funnelId} onChange={(e) => setFunnelId(e.target.value)} aria-label="Воронка">
            {funnels.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <NewDeal funnelId={funnelId} stages={stages} onCreated={() => load()} />
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {loading ? <div className="muted">Загрузка…</div> : (
        <div className="kanban">
          {stages.map((s) => {
            const col = deals.filter((d) => d.stage_id === s.id);
            const sum = col.reduce((a, d) => a + (d.amount_total ?? 0), 0);
            return (
              <div key={s.id} className="column" onDragOver={(e) => e.preventDefault()} onDrop={() => moveTo(s.id)}>
                <div className="col-head">
                  <span>{s.name}</span>
                  <span className="muted small">{col.length} · {money(sum)}</span>
                </div>
                {col.length === 0 && <div className="empty">Пока пусто</div>}
                {col.map((d) => {
                  const days = daysSince(d.stage_changed_at);
                  return (
                    <Link key={d.id} to={`/deals/${d.id}`} className={`deal ${days >= 7 && !d.lost ? 'stuck' : ''}`} draggable onDragStart={() => setDragId(d.id)}>
                      <div className="deal-title">#{d.number} · {d.clients?.name ?? '—'}</div>
                      <div className="muted small">{d.properties?.address ?? 'Адрес не указан'}</div>
                      <div className="small">{money(d.amount_total)} · {days} дн.</div>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NewDeal({ funnelId, stages, onCreated }: { funnelId: string; stages: Stage[]; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[\s()-]/g, '');
    const cleanAddress = address.trim();
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) { setError('Телефон: от 10 до 15 цифр, можно с +'); return; }
    if (cleanName.length < 1 || cleanName.length > 100) { setError('Имя: от 1 до 100 символов'); return; }
    if (cleanAddress.length < 3 || cleanAddress.length > 300) { setError('Адрес: от 3 до 300 символов'); return; }
    const first = stages[0];
    if (!first) { setError('Не загружены этапы воронки'); return; }

    let clientId: string | null = null;
    const { data: existing } = await supabase.from('clients').select('id').eq('phone', cleanPhone).is('deleted_at', null).maybeSingle();
    if (existing) {
      clientId = existing.id;
    } else {
      const { data: created, error: cErr } = await supabase.from('clients').insert({ name: cleanName, phone: cleanPhone }).select('id').single();
      if (cErr || !created) { setError(cErr?.message ?? 'Ошибка клиента'); return; }
      clientId = created.id;
    }
    const { data: prop, error: pErr } = await supabase.from('properties').insert({ client_id: clientId, address: cleanAddress }).select('id').single();
    if (pErr || !prop) { setError(pErr?.message ?? 'Ошибка адреса'); return; }
    const { error: dErr } = await supabase.from('deals').insert({
      client_id: clientId, property_id: prop.id, funnel_id: funnelId, stage_id: first.id, source: 'manual',
    });
    if (dErr) { setError(dErr.message); return; }
    setOpen(false); setName(''); setPhone(''); setAddress('');
    onCreated();
  }

  if (!open) return <button onClick={() => setOpen(true)}>+ Новая сделка</button>;
  return (
    <form className="card inline" onSubmit={create}>
      <input placeholder="Имя клиента" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} required />
      <input placeholder="Телефон (+7…)" value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} required />
      <input placeholder="Адрес" value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} required />
      <button type="submit">Создать</button>
      <button type="button" className="ghost" onClick={() => setOpen(false)}>Отмена</button>
      {error && <div className="error">{error}</div>}
    </form>
  );
}
