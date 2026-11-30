import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Client = { id: string; name: string; phone: string; source: string | null; language: string; is_partner: boolean; companies: { name: string } | null };

export default function Clients() {
  const [rows, setRows] = useState<Client[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('clients')
      .select('id, name, phone, source, language, is_partner, companies(name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setRows((data as unknown as Client[]) ?? []);
      });
  }, []);

  const filtered = rows.filter((c) => {
    const s = q.trim().toLowerCase();
    return !s || c.name.toLowerCase().includes(s) || c.phone.includes(s);
  });

  return (
    <div>
      <h1>Контакты</h1>
      <input className="search" placeholder="Поиск по имени или телефону" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Имя</th><th>Телефон</th><th>Компания</th><th>Источник</th><th>Партнёр</th><th>Язык</th></tr></thead>
        <tbody>
          {filtered.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td><td>{c.phone}</td><td>{c.companies?.name ?? '—'}</td><td>{c.source ?? '—'}</td><td>{c.is_partner ? 'да' : '—'}</td><td>{c.language}</td>
            </tr>
          ))}
          {filtered.length === 0 && <tr><td colSpan={6} className="muted">Контактов пока нет</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
