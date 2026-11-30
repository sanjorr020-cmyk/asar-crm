import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, fmtDateTime } from '../lib/supabase';

type Item = { id: string; kind: 'Замер' | 'Монтаж'; starts_at: string; dealId: string; dealNumber: number; who: string };

// Первая версия календаря: список на 14 дней. Сетка день/неделя и перенос — в следующей части.
export default function Calendar() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const from = new Date().toISOString();
    const to = new Date(Date.now() + 14 * 86_400_000).toISOString();
    Promise.all([
      supabase.from('measurements').select('id, starts_at, deals(id, number), users(full_name)').is('deleted_at', null).gte('starts_at', from).lte('starts_at', to),
      supabase.from('installations').select('id, starts_at, deals(id, number), crews(name)').is('deleted_at', null).gte('starts_at', from).lte('starts_at', to),
    ]).then(([m, i]) => {
      if (m.error || i.error) { setError((m.error ?? i.error)!.message); return; }
      type M = { id: string; starts_at: string; deals: { id: string; number: number } | null; users: { full_name: string } | null };
      type I = { id: string; starts_at: string; deals: { id: string; number: number } | null; crews: { name: string } | null };
      const a: Item[] = ((m.data as unknown as M[]) ?? []).map((r) => ({ id: 'm' + r.id, kind: 'Замер', starts_at: r.starts_at, dealId: r.deals?.id ?? '', dealNumber: r.deals?.number ?? 0, who: r.users?.full_name ?? 'не назначен' }));
      const b: Item[] = ((i.data as unknown as I[]) ?? []).map((r) => ({ id: 'i' + r.id, kind: 'Монтаж', starts_at: r.starts_at, dealId: r.deals?.id ?? '', dealNumber: r.deals?.number ?? 0, who: r.crews?.name ?? 'не назначена' }));
      setItems([...a, ...b].sort((x, y) => x.starts_at.localeCompare(y.starts_at)));
    });
  }, []);

  return (
    <div>
      <h1>Календарь</h1>
      <div className="muted small">Ближайшие 14 дней: замеры и монтажи.</div>
      {error && <div className="error">{error}</div>}
      <section className="card" style={{ marginTop: 12 }}>
        {items.length === 0 && <div className="muted">На ближайшие 14 дней ничего не запланировано</div>}
        {items.map((it) => (
          <div key={it.id} className="line">
            <span>{fmtDateTime(it.starts_at)} · {it.kind} · <Link to={`/crm/deals/${it.dealId}`}>#{it.dealNumber}</Link></span>
            <span className="muted small">{it.who}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
