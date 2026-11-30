import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Funnel = { id: string; name: string; kind: string };
type Stage = { id: string; funnel_id: string; name: string; required: string[]; sort: number };

// Версия 1: справочники только для просмотра. Редактирование — в следующей части.
export default function Settings() {
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [sources, setSources] = useState<{ code: string; name: string }[]>([]);
  const [reasons, setReasons] = useState<{ code: string; name: string }[]>([]);
  const [checklists, setChecklists] = useState<{ id: string; name: string; kind: string }[]>([]);
  const [docs, setDocs] = useState<{ id: string; name: string; locale: string }[]>([]);
  const [priceCount, setPriceCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from('funnels').select('id, name, kind').order('sort'),
      supabase.from('funnel_stages').select('id, funnel_id, name, required, sort').order('sort'),
      supabase.from('lead_sources').select('code, name').order('sort'),
      supabase.from('loss_reasons').select('code, name').order('sort'),
      supabase.from('checklist_templates').select('id, name, kind'),
      supabase.from('document_templates').select('id, name, locale'),
      supabase.from('price_items').select('id', { count: 'exact', head: true }).eq('is_active', true),
    ]).then(([f, s, src, rsn, cl, dt, pr]) => {
      const err = [f, s, src, rsn, cl, dt, pr].find((x) => x.error)?.error;
      if (err) { setError(err.message); return; }
      setFunnels((f.data as Funnel[]) ?? []);
      setStages((s.data as Stage[]) ?? []);
      setSources((src.data as { code: string; name: string }[]) ?? []);
      setReasons((rsn.data as { code: string; name: string }[]) ?? []);
      setChecklists((cl.data as { id: string; name: string; kind: string }[]) ?? []);
      setDocs((dt.data as { id: string; name: string; locale: string }[]) ?? []);
      setPriceCount(pr.count ?? 0);
    });
  }, []);

  return (
    <div>
      <h1>Настройки</h1>
      <div className="muted small">Справочники пока только для просмотра. Редактирование появится в следующей части.</div>
      {error && <div className="error">{error}</div>}

      <section className="card" style={{ marginTop: 12 }}>
        <h2>Воронки и этапы</h2>
        {funnels.map((f) => (
          <div key={f.id} style={{ marginBottom: 10 }}>
            <b>{f.name}</b>
            <div className="small muted">{stages.filter((s) => s.funnel_id === f.id).map((s) => s.name + (s.required.length ? ` (нужно: ${s.required.join(', ')})` : '')).join(' → ')}</div>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Прайс</h2>
        <div className="small">Активных позиций: {priceCount}. Демо-прайс помечен «ДЕМО (не прайс)».</div>
      </section>
      <section className="card">
        <h2>Источники лидов</h2>
        <div className="small">{sources.map((s) => s.name).join(' · ')}</div>
      </section>
      <section className="card">
        <h2>Причины отказа</h2>
        <div className="small">{reasons.map((r) => r.name).join(' · ')}</div>
      </section>
      <section className="card">
        <h2>Чек-листы</h2>
        {checklists.map((c) => <div key={c.id} className="line"><span>{c.name}</span><span className="muted small">{c.kind}</span></div>)}
      </section>
      <section className="card">
        <h2>Шаблоны документов</h2>
        {docs.map((d) => <div key={d.id} className="line"><span>{d.name}</span><span className="muted small">{d.locale}</span></div>)}
      </section>
    </div>
  );
}
