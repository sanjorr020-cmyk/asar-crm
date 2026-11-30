import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Company = { id: string; name: string; kind: string; phone: string | null; address: string | null; is_partner: boolean; partner_commission_type: string | null; partner_commission_value: number | null };

const KIND: Record<string, string> = { developer: 'Застройщик', designer: 'Дизайнер', foreman: 'Прораб', repair_crew: 'Ремонтная бригада', commercial: 'Коммерция', other: 'Другое' };

export default function Companies() {
  const [rows, setRows] = useState<Company[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.from('companies').select('id, name, kind, phone, address, is_partner, partner_commission_type, partner_commission_value').is('deleted_at', null).order('name')
      .then(({ data, error }) => { if (error) setError(error.message); else setRows((data as Company[]) ?? []); });
  }, []);
  return (
    <div>
      <h1>Компании</h1>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Название</th><th>Тип</th><th>Телефон</th><th>Адрес</th><th>Партнёр</th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{KIND[c.kind] ?? c.kind}</td>
              <td>{c.phone ?? '—'}</td>
              <td>{c.address ?? '—'}</td>
              <td>{c.is_partner ? (c.partner_commission_type === 'percent' ? `${c.partner_commission_value}%` : `${new Intl.NumberFormat('ru-RU').format(c.partner_commission_value ?? 0)} ₸`) : '—'}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="muted">Компаний пока нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
