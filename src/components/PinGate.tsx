import { useState, type ReactNode } from 'react';

// Вход по PIN. Проверка PIN делается на сервере (функция базы), здесь только ввод.
export default function PinGate({ title, storageKey, remember, check, children }: {
  title: string;
  storageKey: string;
  remember?: boolean;
  check: (pin: string) => Promise<void>;
  children: (pin: string) => ReactNode;
}) {
  const [pin, setPin] = useState<string | null>(() => {
    try { return sessionStorage.getItem(storageKey) ?? localStorage.getItem(storageKey); } catch { return null; }
  });
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (pin) return <>{children(pin)}</>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await check(input);
      try {
        sessionStorage.setItem(storageKey, input);
        if (remember) localStorage.setItem(storageKey, input);
      } catch { /* приватный режим */ }
      setPin(input);
    } catch {
      setError('Неверный PIN-код');
    }
    setBusy(false);
  }

  return (
    <form className="pin-gate card" onSubmit={submit}>
      <h1>{title}</h1>
      <label>PIN-код
        <input inputMode="numeric" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value.replace(/\D/g, '').slice(0, 8))} aria-label="PIN-код" />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button type="submit" className="primary" disabled={busy || input.length < 4}>{busy ? 'Проверяем…' : 'Войти'}</button>
    </form>
  );
}
