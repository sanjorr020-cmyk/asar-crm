import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Layers, CheckSquare, Calendar, MessageSquare, BarChart3, Settings, PanelLeftOpen, PanelLeftClose, type LucideIcon } from 'lucide-react';

export type Module = { to: string; label: string; icon: LucideIcon; badge?: number; roles?: string[]; match?: string };

export const OWNER = ['owner', 'admin'];

export function modules(counts: { leads: number; overdue: number }): Module[] {
  return [
    { to: '/crm/start', label: 'CRM', icon: Layers, badge: counts.leads, match: '/crm' },
    { to: '/tasks', label: 'Задачи', icon: CheckSquare, badge: counts.overdue },
    { to: '/calendar', label: 'Календарь', icon: Calendar },
    { to: '/chats', label: 'Чаты', icon: MessageSquare },
    { to: '/reports', label: 'Отчёты', icon: BarChart3, roles: OWNER },
    { to: '/settings', label: 'Настройки', icon: Settings, roles: OWNER },
  ];
}

export default function Rail({ items, onOpenChange }: { items: Module[]; onOpenChange?: (open: boolean) => void }) {
  const location = useLocation();
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem('rail-open') === '1'; } catch { return false; }
  });
  function toggle() {
    const next = !open;
    setOpen(next);
    onOpenChange?.(next);
    try { localStorage.setItem('rail-open', next ? '1' : '0'); } catch { /* приватный режим */ }
  }
  return (
    <aside className={`rail ${open ? 'open' : ''}`} aria-label="Модули">
      {items.map((m) => {
        const Icon = m.icon;
        return (
          <NavLink key={m.to} to={m.to} data-label={m.label} title={open ? undefined : m.label}
            className={({ isActive }) => `rail-item ${isActive || (m.match && location.pathname.startsWith(m.match)) ? 'active' : ''}`}>
            <span style={{ position: 'relative', display: 'inline-flex' }}><Icon size={22} aria-hidden="true" />
              {m.badge ? <span className="badge" aria-label={`${m.badge}`}>{m.badge}</span> : null}
            </span>
            <span className="rail-label">{m.label}</span>
          </NavLink>
        );
      })}
      <div className="rail-toggle">
        <button onClick={toggle} aria-expanded={open} aria-label={open ? 'Свернуть панель' : 'Развернуть панель'}>
          {open ? <PanelLeftClose size={20} aria-hidden="true" /> : <PanelLeftOpen size={20} aria-hidden="true" />}
          {open && <span>Свернуть</span>}
        </button>
      </div>
    </aside>
  );
}
