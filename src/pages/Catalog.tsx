import { useEffect, useState } from 'react';
import { supabase, money } from '../lib/supabase';

type Item = { id: string; name: string; category: string; unit: string; price: number; is_active: boolean };
const UNIT: Record<string, string> = { m2: 'м²', m: 'м', pcs: 'шт' };

export default function Catalog() {
  const [rows, setRows] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.from('price_items').select('id, name, category, unit, price, is_active').is('deleted_at', null).order('category')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as Item[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Каталог</h1>
      <div className="muted small">Прайс. Редактирование — владелец, в следующей части. Демо-позиции помечены «ДЕМО».</div>
      {error && <div className="error">{error}</div>}
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Позиция</th><th>Категория</th><th>Ед.</th><th style={{ textAlign: 'right' }}>Цена</th></tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.category}</td><td>{UNIT[r.unit] ?? r.unit}</td><td style={{ textAlign: 'right' }}>{money(r.price)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
