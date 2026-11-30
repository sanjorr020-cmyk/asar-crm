import { useEffect, useState } from 'react';
import { supabase, fmtDateTime } from '../lib/supabase';

type Lead = {
  id: string;
  name: string | null;
  phone: string | null;
  message: string | null;
  status: 'new' | 'in_progress' | 'qualified' | 'spam' | 'duplicate';
  created_at: string;
  lead_sources: { name: string } | null;
};

const STATUS_NAMES: Record<Lead['status'], string> = {
  new: 'Новый', in_progress: 'В работе', qualified: 'Квалифицирован', spam: 'Спам', duplicate: 'Дубль',
};
const FILTERS: (Lead['status'] | 'all')[] = ['all', 'new', 'in_progress', 'qualified', 'duplicate', 'spam'];

export default function Leads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [filter, setFilter] = useState<(Lead['status'] | 'all')>('all');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    let q = supabase.from('leads').select('id, name, phone, message, status, created_at, lead_sources(name)').is('deleted_at', null).order('created_at', { ascending: false });
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error } = await q;
    if (error) { setError(error.message); return; }
    setLeads((data as unknown as Lead[]) ?? []);
  }
  useEffect(() => { load(); }, [filter]);

  async function setStatus(id: string, status: Lead['status']) {
    setError(null);
    const patch: Record<string, unknown> = { status };
    if (status === 'in_progress') patch.first_response_at = new Date().toISOString();
    const { error } = await supabase.from('leads').update(patch).eq('id', id);
    if (error) setError(error.message); else load();
  }

  // Квалификация: создать клиента и сделку в воронке «Продажа»
  async function qualify(l: Lead) {
    setError(null);
    if (!l.phone) { setError('Чтобы квалифицировать лид, нужен телефон'); return; }
    const { data: fun, error: fErr } = await supabase.from('funnels').select('id').eq('kind', 'sale').single();
    if (fErr || !fun) { setError(fErr?.message ?? 'Нет воронки «Продажа»'); return; }
    const { data: st, error: sErr } = await supabase.from('funnel_stages').select('id').eq('funnel_id', fun.id).eq('key', 'new').single();
    if (sErr || !st) { setError(sErr?.message ?? 'Нет этапа «Новая заявка»'); return; }
    let clientId: string;
    const { data: existing } = await supabase.from('clients').select('id').eq('phone', l.phone).is('deleted_at', null).maybeSingle();
    if (existing) clientId = existing.id;
    else {
      const { data: c, error: cErr } = await supabase.from('clients').insert({ name: l.name ?? l.phone, phone: l.phone }).select('id').single();
      if (cErr || !c) { setError(cErr?.message ?? 'Ошибка клиента'); return; }
      clientId = c.id;
    }
    const { data: d, error: dErr } = await supabase.from('deals').insert({ client_id: clientId, funnel_id: fun.id, stage_id: st.id, source: l.lead_sources ? 'lead' : 'manual' }).select('id').single();
    if (dErr || !d) { setError(dErr?.message ?? 'Ошибка сделки'); return; }
    const { error: uErr } = await supabase.from('leads').update({ status: 'qualified', client_id: clientId, deal_id: d.id }).eq('id', l.id);
    if (uErr) { setError(uErr.message); return; }
    load();
  }

  // Дубль: склеиваем с уже существующим лидом по телефону
  async function markDuplicate(l: Lead) {
    setError(null);
    const { data: other } = await supabase.from('leads').select('id').eq('phone', l.phone ?? '').neq('id', l.id).is('deleted_at', null).order('created_at').limit(1).maybeSingle();
    if (!other) { setError('Не найден исходный лид с таким телефоном'); return; }
    const { error } = await supabase.from('leads').update({ status: 'duplicate', duplicate_of: other.id }).eq('id', l.id);
    if (error) setError(error.message); else load();
  }

  return (
    <div>
      <h1>Лиды</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        {FILTERS.map((f) => (
          <button key={f} className={filter === f ? '' : 'ghost'} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Все' : STATUS_NAMES[f]}
          </button>
        ))}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <table>
        <thead><tr><th>Имя</th><th>Телефон</th><th>Источник</th><th>Сообщение</th><th>Получен</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {leads.map((l) => (
            <tr key={l.id}>
              <td>{l.name ?? '—'}</td>
              <td>{l.phone ?? '—'}</td>
              <td>{l.lead_sources?.name ?? '—'}</td>
              <td className="small">{l.message ?? '—'}</td>
              <td className="small">{fmtDateTime(l.created_at)}</td>
              <td>{STATUS_NAMES[l.status]}</td>
              <td className="row">
                {l.status === 'new' && <button className="ghost" onClick={() => setStatus(l.id, 'in_progress')}>В работу</button>}
                {(l.status === 'new' || l.status === 'in_progress') && <button onClick={() => qualify(l)}>Квалифицировать</button>}
                {(l.status === 'new' || l.status === 'in_progress') && <button className="ghost" onClick={() => markDuplicate(l)}>Дубль</button>}
                {(l.status === 'new' || l.status === 'in_progress') && <button className="ghost" onClick={() => setStatus(l.id, 'spam')}>Спам</button>}
              </td>
            </tr>
          ))}
          {leads.length === 0 && <tr><td colSpan={7} className="muted">В этом статусе лидов нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
