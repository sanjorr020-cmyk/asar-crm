import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, stageTitle, daysSince } from '../lib/supabase';

type Row = { id: string; number: number; stage: string; stage_changed_at: string; clients: { name: string } | null };

export default function Today() {
  const [stuck, setStuck] = useState<Row[]>([]);
  const [newDeals, setNewDeals] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('deals')
      .select('id, number, stage, stage_changed_at, clients(name)')
      .is('deleted_at', null)
      .eq('lost', false)
      .order('stage_changed_at')
      .then(({ data, error }) => {
        if (error) { setError(error.message); return; }
        const rows = (data as unknown as Row[]) ?? [];
        setNewDeals(rows.filter((r) => r.stage === 'new_request'));
        setStuck(rows.filter((r) => r.stage !== 'closed' && daysSince(r.stage_changed_at) >= 7));
      });
  }, []);

  return (
    <div>
      <h1>Сегодня</h1>
      {error && <div className="error">{error}</div>}
      <section className="card">
        <h2>Новые заявки ({newDeals.length})</h2>
        {newDeals.length === 0 && <div className="muted">Новых заявок нет</div>}
        {newDeals.map((d) => <DealLine key={d.id} d={d} />)}
      </section>
      <section className="card">
        <h2>Зависшие сделки, 7+ дней ({stuck.length})</h2>
        {stuck.length === 0 && <div className="muted">Зависших сделок нет</div>}
        {stuck.map((d) => <DealLine key={d.id} d={d} />)}
      </section>
    </div>
  );
}

function DealLine({ d }: { d: Row }) {
  return (
    <Link to={`/deals/${d.id}`} className="line">
      <span>#{d.number} · {d.clients?.name ?? '—'}</span>
      <span className="muted small">{stageTitle(d.stage)} · {daysSince(d.stage_changed_at)} дн.</span>
    </Link>
  );
}
