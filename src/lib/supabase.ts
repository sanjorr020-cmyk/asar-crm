import { createClient } from '@supabase/supabase-js';

// Ключи не хранятся в коде. Значения задаются в переменных окружения (Vercel / .env.local).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY');
}

// Публичный (publishable) ключ безопасен для браузера только вместе с RLS.
// Service-role ключ сюда класть нельзя никогда.
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const STAGES = [
  { id: 'new_request', title: 'Новая заявка' },
  { id: 'measure_scheduled', title: 'Замер назначен' },
  { id: 'estimate_sent', title: 'Смета отправлена' },
  { id: 'contract_prepayment', title: 'Договор и предоплата' },
  { id: 'canvas_production', title: 'Производство полотна' },
  { id: 'install_scheduled', title: 'Монтаж назначен' },
  { id: 'install_done', title: 'Монтаж завершён' },
  { id: 'closed', title: 'Закрыта' },
] as const;

export type StageId = (typeof STAGES)[number]['id'];

export function stageTitle(id: string) {
  return STAGES.find((s) => s.id === id)?.title ?? id;
}

export function money(v: number | null | undefined) {
  return new Intl.NumberFormat('ru-RU').format(v ?? 0) + ' ₸';
}

export function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}
