import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Star, Settings2, Filter, X, ChevronDown, Phone, MessageCircle, Plus } from 'lucide-react';
import { supabase, money, daysSince, fmtDateTime } from '../lib/supabase';
import { loadFunnels, loadStages, type Funnel, type Stage } from '../lib/funnels';

type DealRaw = {
  id: string;
  number: number;
  stage_id: string;
  lost: boolean;
  lost_reason: string | null;
  amount_total: number;
  created_at: string;
  stage_changed_at: string;
  manager_id: string | null;
  clients: { name: string; phone: string } | null;
  properties: { address: string } | null;
  users: { full_name: string } | null;
};
type Deal = DealRaw & { openTasks: number; overdueTasks: number };
type Preset = 'none' | 'active' | 'mine' | 'overdue' | 'nodeal' | 'new';

const PRESETS: { key: Preset; label: string }[] = [
  { key: 'active', label: 'В работе' },
  { key: 'mine', label: 'Мои' },
  { key: 'overdue', label: 'Просроченные' },
  { key: 'nodeal', label: 'Без дел' },
  { key: 'new', label: 'Новые' },
];

function initials(name: string | null | undefined) {
  if (!name) return '—';
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

export default function Deals() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [funnelId, setFunnelId] = useState('');
  const [stages, setStages] = useState<Stage[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState<Preset>('none');
  const [presetOpen, setPresetOpen] = useState(false);
  const [starred, setStarred] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [lossFor, setLossFor] = useState<string | null>(null);
  const [reasons, setReasons] = useState<{ code: string; name: string }[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createMenu, setCreateMenu] = useState(false);

  useEffect(() => {
    loadFunnels().then((f) => { setFunnels(f); if (f[0]) setFunnelId(f[0].id); }).catch((e) => setError(e.message));
    supabase.from('loss_reasons').select('code, name').order('sort').then(({ data }) => setReasons((data as { code: string; name: string }[]) ?? []));
    supabase.auth.getSession().then(async ({ data }) => {
      const uid = data.session?.user.id;
      if (!uid) return;
      const { data: me } = await supabase.from('users').select('id').eq('auth_user_id', uid).maybeSingle();
      setMeId(me?.id ?? null);
    });
    try { setStarred(localStorage.getItem('star:deals') === '1'); } catch { /* приватный режим */ }
  }, []);

  useEffect(() => { if (params.get('new') === '1') setCreateOpen(true); }, [params]);

  async function load(fid = funnelId) {
    if (!fid) return;
    setLoading(true);
    setError(null);
    try {
      const st = await loadStages(fid);
      setStages(st);
      const { data, error } = await supabase
        .from('deals')
        .select('id, number, stage_id, lost, lost_reason, amount_total, created_at, stage_changed_at, manager_id, clients(name, phone), properties(address), users(full_name)')
        .eq('funnel_id', fid)
        .is('deleted_at', null)
        .order('stage_changed_at', { ascending: false });
      if (error) throw error;
      const ids = ((data as unknown as DealRaw[]) ?? []).map((d) => d.id);
      const { data: tasks } = ids.length
        ? await supabase.from('tasks').select('deal_id, due_at').in('deal_id', ids).eq('status', 'open').is('deleted_at', null)
        : { data: [] as { deal_id: string; due_at: string | null }[] };
      const now = Date.now();
      const counts = new Map<string, { open: number; overdue: number }>();
      (tasks ?? []).forEach((t) => {
        const c = counts.get(t.deal_id) ?? { open: 0, overdue: 0 };
        c.open += 1;
        if (t.due_at && new Date(t.due_at).getTime() < now) c.overdue += 1;
        counts.set(t.deal_id, c);
      });
      setDeals(((data as unknown as DealRaw[]) ?? []).map((d) => ({ ...d, openTasks: counts.get(d.id)?.open ?? 0, overdueTasks: counts.get(d.id)?.overdue ?? 0 })));
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }

  useEffect(() => { load(funnelId); setPreset('none'); }, [funnelId]);

  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);
  const isClosedStage = (d: Deal) => { const s = stageById.get(d.stage_id); return !!s && (s.is_success || s.is_failure); };
  const isActive = (d: Deal) => !d.lost && !isClosedStage(d);

  const counters = {
    overdue: deals.filter((d) => isActive(d) && d.overdueTasks > 0).length,
    nodeal: deals.filter((d) => isActive(d) && d.openTasks === 0).length,
    newly: deals.filter((d) => stageById.get(d.stage_id)?.key === 'new').length,
  };

  const filtered = deals.filter((d) => {
    if (preset === 'active' && !isActive(d)) return false;
    if (preset === 'mine' && (!meId || d.manager_id !== meId)) return false;
    if (preset === 'overdue' && !(isActive(d) && d.overdueTasks > 0)) return false;
    if (preset === 'nodeal' && !(isActive(d) && d.openTasks === 0)) return false;
    if (preset === 'new' && stageById.get(d.stage_id)?.key !== 'new') return false;
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = [String(d.number), d.clients?.name, d.clients?.phone, d.properties?.address].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  async function moveTo(stageId: string) {
    if (!dragId) return;
    const prev = deals;
    const now = new Date().toISOString();
    setDeals(deals.map((d) => (d.id === dragId ? { ...d, stage_id: stageId, stage_changed_at: now } : d)));
    const { error } = await supabase.from('deals').update({ stage_id: stageId }).eq('id', dragId);
    if (error) { setDeals(prev); setError(error.message); }
    setDragId(null);
  }

  async function moveToSuccess() {
    const success = stages.find((s) => s.is_success);
    if (!dragId || !success) { setDragId(null); return; }
    await moveTo(success.id);
  }

  async function moveToLost(reason: string) {
    const id = lossFor;
    const failure = stages.find((s) => s.is_failure);
    setLossFor(null);
    if (!id || !failure) return;
    const { error } = await supabase.from('deals').update({ stage_id: failure.id, lost: true, lost_reason: reason }).eq('id', id);
    if (error) setError(error.message); else load();
    setDragId(null);
  }

  function toggleStar() {
    const next = !starred;
    setStarred(next);
    try { localStorage.setItem('star:deals', next ? '1' : '0'); } catch { /* приватный режим */ }
  }

  const activePreset = PRESETS.find((p) => p.key === preset);

  return (
    <div>
      <div className="page-head">
        <h1>Сделки</h1>
        <button className="star" aria-pressed={starred} aria-label="В избранное" onClick={toggleStar}><Star size={18} fill={starred ? 'currentColor' : 'none'} aria-hidden="true" /></button>
        <div className="create-group" style={{ marginLeft: 'auto' }}>
          <button className="create main-btn" onClick={() => setCreateOpen(true)}><Plus size={16} aria-hidden="true" /> Создать</button>
          <button className="create caret" aria-label="Другие варианты создания" aria-expanded={createMenu} onClick={() => setCreateMenu(!createMenu)}><ChevronDown size={16} aria-hidden="true" /></button>
          {createMenu && (
            <div className="create-menu" onMouseLeave={() => setCreateMenu(false)}>
              <Link to="/crm/leads" onClick={() => setCreateMenu(false)}>Лид</Link>
              <Link to="/crm/deals?new=1" onClick={() => setCreateMenu(false)}>Сделка</Link>
              <Link to="/crm/clients" onClick={() => setCreateMenu(false)}>Контакт</Link>
              <Link to="/crm/measurements" onClick={() => setCreateMenu(false)}>Замер</Link>
            </div>
          )}
        </div>
        <select value={funnelId} onChange={(e) => setFunnelId(e.target.value)} aria-label="Воронка">
          {funnels.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button aria-label="Настройки вида" title="Настройки вида — в следующей части" disabled><Settings2 size={18} aria-hidden="true" /></button>
      </div>

      <div className="page-head" style={{ marginBottom: 0 }}>
        <div className="filter-bar">
          <Filter size={16} aria-hidden="true" style={{ color: 'var(--muted)' }} />
          {activePreset && <span className="chip">{activePreset.label}<button aria-label="Убрать фильтр" onClick={() => setPreset('none')}><X size={14} aria-hidden="true" /></button></span>}
          {search && <span className="chip">Поиск: {search}<button aria-label="Очистить поиск" onClick={() => setSearch('')}><X size={14} aria-hidden="true" /></button></span>}
          <input type="search" placeholder="Поиск по номеру, клиенту, телефону, адресу" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Поиск по сделкам" />
          <button className="ghost" aria-expanded={presetOpen} onClick={() => setPresetOpen(!presetOpen)}>Фильтры <ChevronDown size={14} aria-hidden="true" /></button>
          {presetOpen && (
            <div className="preset-menu" onMouseLeave={() => setPresetOpen(false)}>
              {PRESETS.map((p) => <button key={p.key} onClick={() => { setPreset(p.key); setPresetOpen(false); }}>{p.label}</button>)}
              <button onClick={() => { setPreset('none'); setPresetOpen(false); }}>Сбросить</button>
            </div>
          )}
        </div>
      </div>

      <div className="second-row">
        <div className="segments" role="group" aria-label="Вид">
          <button aria-pressed="true">Канбан</button>
          <button disabled title="В следующей части">Список</button>
          <button disabled title="В следующей части">Календарь</button>
          <button disabled title="В следующей части">Сроки</button>
        </div>
        <button className="counter" aria-pressed={preset === 'overdue'} onClick={() => setPreset(preset === 'overdue' ? 'none' : 'overdue')}><b>{counters.overdue}</b> Просрочены</button>
        <button className="counter" aria-pressed={preset === 'nodeal'} onClick={() => setPreset(preset === 'nodeal' ? 'none' : 'nodeal')}><b>{counters.nodeal}</b> Без дел</button>
        <button className="counter" aria-pressed={preset === 'new'} onClick={() => setPreset(preset === 'new' ? 'none' : 'new')}><b>{counters.newly}</b> Новые</button>
        <div style={{ marginLeft: 'auto' }}>
          <button disabled title="В следующей части">Автоматизации</button>
        </div>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {loading ? <div className="muted">Загрузка…</div> : (
        <div className="kanban">
          {stages.map((s) => {
            const col = filtered.filter((d) => d.stage_id === s.id);
            const sum = col.reduce((a, d) => a + (d.amount_total ?? 0), 0);
            return (
              <div key={s.id} className="kcol" onDragOver={(e) => e.preventDefault()} onDrop={() => { if (s.is_failure && dragId) setLossFor(dragId); else moveTo(s.id); }}>
                <div className="kchevron" style={{ background: s.color }}>
                  <span>{s.name}</span><span className="cnt">{col.length}</span>
                </div>
                <div className="ksum">{money(sum)}</div>
                <QuickDeal funnelId={funnelId} stageId={s.id} onCreated={() => load()} />
                {col.length === 0 && <div className="empty">Пока пусто</div>}
                {col.map((d) => <DealCardView key={d.id} d={d} onDragStart={() => setDragId(d.id)} />)}
              </div>
            );
          })}
        </div>
      )}

      {dragId && (
        <div className="drop-zones" aria-label="Зоны завершения">
          <div className="drop-zone ok" onDragOver={(e) => e.preventDefault()} onDrop={moveToSuccess}>Успешно</div>
          <div className="drop-zone fail" onDragOver={(e) => e.preventDefault()} onDrop={() => setLossFor(dragId)}>Провалено</div>
        </div>
      )}

      {lossFor && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Причина отказа" onClick={() => setLossFor(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Причина отказа</h2>
            <div className="muted small">Причина обязательна. Справочник редактируется в Настройках.</div>
            <div className="reasons">
              {reasons.map((r) => <button key={r.code} onClick={() => moveToLost(r.code)}>{r.name}</button>)}
            </div>
            <button className="ghost" onClick={() => setLossFor(null)}>Отмена</button>
          </div>
        </div>
      )}

      {createOpen && <NewDealModal funnelId={funnelId} stage={stages[0]} onClose={() => { setCreateOpen(false); setParams({}); navigate('/crm/deals', { replace: true }); }} onCreated={() => { setCreateOpen(false); setParams({}); load(); }} />}
    </div>
  );
}

function DealCardView({ d, onDragStart }: { d: Deal; onDragStart: () => void }) {
  const days = daysSince(d.stage_changed_at);
  const stuck = !d.lost && days >= 7;
  const phone = d.clients?.phone ?? '';
  const waNumber = phone.replace(/[^0-9]/g, '');
  return (
    <div className={`kcard ${stuck ? 'stuck' : ''}`} draggable onDragStart={onDragStart}>
      <div className="kcard-top">
        <Link className="kcard-title" to={`/crm/deals/${d.id}`}>Сделка #{d.number}</Link>
        <span className="kcard-amount">{money(d.amount_total)}</span>
      </div>
      <div className="kcard-client">{d.clients?.name ?? '—'}</div>
      <div className="kcard-meta">{fmtDateTime(d.created_at)} · {d.properties?.address ?? 'адрес не указан'}</div>
      <div className="kcard-owner"><span className="avatar" aria-hidden="true">{initials(d.users?.full_name)}</span><span>{d.users?.full_name ?? 'Не назначен'}</span></div>
      <div className="kcard-foot">
        <span className={`tasks-open ${d.overdueTasks > 0 ? 'overdue' : ''}`} title={d.overdueTasks > 0 ? `Просроченных дел: ${d.overdueTasks}` : undefined}>Дела {d.openTasks}</span>
        <Link to={`/crm/deals/${d.id}`}>+ Запланировать</Link>
        <span className="spacer" />
        {phone && <a className="icon-btn" href={`tel:${phone}`} aria-label="Позвонить"><Phone size={16} aria-hidden="true" /></a>}
        {waNumber && <a className="icon-btn" href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer" aria-label="Написать в WhatsApp"><MessageCircle size={16} aria-hidden="true" /></a>}
      </div>
    </div>
  );
}

function QuickDeal({ funnelId, stageId, onCreated, initialOpen = false }: { funnelId: string; stageId: string; onCreated: () => void; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanPhone = phone.replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) { setError('Телефон: 10–15 цифр'); return; }
    const sum = Number(amount || 0);
    if (!Number.isInteger(sum) || sum < 0) { setError('Сумма — целое число от 0'); return; }
    let clientId: string;
    const { data: existing } = await supabase.from('clients').select('id').eq('phone', cleanPhone).is('deleted_at', null).maybeSingle();
    if (existing) clientId = existing.id;
    else {
      const { data: c, error: cErr } = await supabase.from('clients').insert({ name: name.trim() || cleanPhone, phone: cleanPhone }).select('id').single();
      if (cErr || !c) { setError(cErr?.message ?? 'Ошибка клиента'); return; }
      clientId = c.id;
    }
    const { data: p, error: pErr } = await supabase.from('properties').insert({ client_id: clientId, address: 'Адрес уточнить' }).select('id').single();
    if (pErr || !p) { setError(pErr?.message ?? 'Ошибка адреса'); return; }
    const { error: dErr } = await supabase.from('deals').insert({ client_id: clientId, property_id: p.id, funnel_id: funnelId, stage_id: stageId, amount_total: sum, source: 'manual' });
    if (dErr) { setError(dErr.message); return; }
    setOpen(false); setName(''); setPhone(''); setAmount('');
    onCreated();
  }

  if (!open) return <button className="kadd" onClick={() => setOpen(true)}>+ Быстрая сделка</button>;
  return (
    <form className="kquick" onSubmit={create}>
      <input placeholder="Имя клиента" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-label="Имя клиента" />
      <input placeholder="Телефон (+7…)" value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} aria-label="Телефон" required />
      <input placeholder="Сумма, ₸" value={amount} inputMode="numeric" onChange={(e) => setAmount(e.target.value)} aria-label="Сумма" />
      <div className="row">
        <button type="submit" className="primary">Создать</button>
        <button type="button" className="ghost" onClick={() => setOpen(false)}>Отмена</button>
      </div>
      {error && <div className="error">{error}</div>}
    </form>
  );
}

function NewDealModal({ funnelId, stage, onClose, onCreated }: { funnelId: string; stage: Stage | undefined; onClose: () => void; onCreated: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Новая сделка" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Новая сделка</h2>
        <QuickDeal funnelId={funnelId} stageId={stage?.id ?? ''} onCreated={onCreated} initialOpen />
      </div>
    </div>
  );
}
