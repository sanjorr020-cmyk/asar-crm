import { createClient } from '@supabase/supabase-js';

// Ключи не хранятся в коде. Значения задаются в переменных окружения (Vercel / .env.local).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY');
}

// Публичный (publishable) ключ безопасен для браузера только вместе с RLS.
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export function money(v: number | null | undefined) {
  return new Intl.NumberFormat('ru-RU').format(v ?? 0) + ' ₸';
}

export function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Almaty' });
}
