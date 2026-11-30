# Asar CRM

Веб-CRM для компании натяжных потолков Asar (React + Vite + Supabase).

## Запуск

```bash
npm install
npm run dev
```

## Переменные окружения (необязательны, есть значения по умолчанию)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` — публичный publishable-ключ, доступ ограничен RLS.

## Состояние

- Supabase-проект `asar-crm` (регион ap-southeast-1): схема из ТЗ, роли, RLS, журнал изменений.
- MVP-экраны: вход, «Сегодня», канбан сделок (8 этапов), карточка сделки с оплатами, клиенты.
- Не сделано: Telegram mini-app для замерщиков и монтажников, сметы/калькулятор, автоматизации, WhatsApp.

## Безопасность

- Ключи не хранятся в коде: `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY` задаются в Vercel (Settings -> Environment Variables) и в `.env.local` локально. `.env*` в `.gitignore`.
- Service-role ключ Supabase нельзя использовать во фронтенде и класть в репозиторий.
- Доступ к данным ограничен RLS на уровне базы, а не скрытием кнопок.
- Заголовки безопасности (HSTS, CSP, X-Frame-Options, nosniff) заданы в `vercel.json`.
- Автовыход после 15 минут бездействия.
- В Supabase вручную: включить Leaked Password Protection (Authentication -> Providers -> Email), включить MFA для владельца, проверить лимиты попыток входа.
