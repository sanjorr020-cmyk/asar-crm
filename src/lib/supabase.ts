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
