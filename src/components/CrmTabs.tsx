import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

type Tab = { to: string; label: string; hide?: string[]; overflow?: boolean; owner?: boolean };

// Первые 8 вкладок видны сразу, остальные — в «Ещё ▾». Видимость по роли: hide.
const TABS: Tab[] = [
  { to: 'start', label: 'Старт' },
  { to: 'leads', label: 'Лиды' },
  { to: 'deals', label: 'Сделки' },
  { to: 'measurements', label: 'Замеры' },
  { to: 'installations', label: 'Монтажи' },
  { to: 'workshop', label: 'Цех', hide: ['manager'] },
  { to: 'clients', label: 'Контакты' },
  { to: 'companies', label: 'Компании' },
  { to: 'payments', label: 'Оплаты', overflow: true },
  { to: 'catalog', label: 'Каталог', overflow: true },
  { to: 'analytics', label: 'Аналитика', overflow: true, owner: true },
];

export default function CrmTabs({ role }: { role: string | null }) {
  const [more, setMore] = useState(false);
  const visible = TABS.filter((t) => {
    if (t.owner && !['owner', 'admin'].includes(role ?? '')) return false;
    if (t.hide && t.hide.includes(role ?? '')) return false;
    return true;
  });
  const primary = visible.filter((t) => !t.overflow);
  const overflow = visible.filter((t) => t.overflow);
  return (
    <nav className="crm-tabs" aria-label="Разделы CRM">
      {primary.map((t) => <NavLink key={t.to} to={t.to} className={({ isActive }) => `crm-tab ${isActive ? 'active' : ''}`}>{t.label}</NavLink>)}
      {overflow.length > 0 && (
        <div className="crm-more">
          <button className="crm-tab" style={{ background: 'none', border: 0, borderRadius: 0, display: 'flex', gap: 4, alignItems: 'center', color: 'var(--muted)' }}
            aria-expanded={more} onClick={() => setMore(!more)}>Ещё <ChevronDown size={16} aria-hidden="true" /></button>
          {more && (
            <div className="crm-more-menu" onMouseLeave={() => setMore(false)}>
              {overflow.map((t) => <NavLink key={t.to} to={t.to} onClick={() => setMore(false)}>{t.label}</NavLink>)}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
