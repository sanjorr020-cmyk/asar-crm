import { useEffect, useState } from 'react';
import { adminApi, randomOfficeKey } from '../lib/queue';

const ADMIN_KEY = 'admin_pin';

// Раздел «Настройки»: вход по PIN администратора, смена PIN и ключа экрана
export default function AdminSettings({ onClose }: { onClose: () => void }) {
  const [admin, setAdmin] = useState<string | null>(() => {
    try { return sessionStorage.getItem(ADMIN_KEY); } catch { return null; }
  });
  const [setupNeeded, setSetupNeeded] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi.setupNeeded().then(setSetupNeeded).catch((e: Error) => setError(e.message));
  }, []);

  if (admin) return <Panel admin={admin} onClose={onClose} onLogout={() => { sessionStorage.removeItem(ADMIN_KEY); setAdmin(null); }} />;
  if (setupNeeded === null) return <div className="muted">Загрузка…</div>;

  return setupNeeded
    ? <FirstSetup onDone={(pin) => { sessionStorage.setItem(ADMIN_KEY, pin); setAdmin(pin); }} onClose={onClose} />
    : <Login onDone={(pin) => { sessionStorage.setItem(ADMIN_KEY, pin); setAdmin(pin); }} onClose={onClose} error={error} />;
}

function Shell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <div className="row end"><button className="ghost" onClick={onClose}>Закрыть</button></div>
      </div>
    </div>
  );
}

function FirstSetup({ onDone, onClose }: { onDone: (pin: string) => void; onClose: () => void }) {
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[0-9]{6,12}$/.test(pin)) { setError('PIN администратора: от 6 до 12 цифр'); return; }
    if (pin !== again) { setError('PIN не совпадает'); return; }
    try { await adminApi.firstSetup(pin); onDone(pin); } catch (err) { setError((err as Error).message); }
  }
  return (
    <Shell title="Настройки: первый вход" onClose={onClose}>
      <form onSubmit={submit} className="admin-form">
        <p className="muted small">Задайте PIN администратора. Он нужен для смены PIN-кодов и ключа экрана клиентов. Запишите его в надёжном месте.</p>
        <label>Новый PIN администратора<input inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))} /></label>
        <label>Повторите PIN<input inputMode="numeric" value={again} onChange={(e) => setAgain(e.target.value.replace(/\D/g, '').slice(0, 12))} /></label>
        {error && <div className="error" role="alert">{error}</div>}
        <button type="submit" className="primary">Сохранить и войти</button>
      </form>
    </Shell>
  );
}

function Login({ onDone, onClose, error: initial }: { onDone: (pin: string) => void; onClose: () => void; error: string | null }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(initial);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const ok = await adminApi.verify(pin);
      if (ok) onDone(pin); else setError('Неверный PIN администратора');
    } catch { setError('Неверный PIN администратора'); }
  }
  return (
    <Shell title="Настройки: вход администратора" onClose={onClose}>
      <form onSubmit={submit} className="admin-form">
        <label>PIN администратора<input inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))} /></label>
        {error && <div className="error" role="alert">{error}</div>}
        <button type="submit" className="primary" disabled={pin.length < 6}>Войти</button>
      </form>
    </Shell>
  );
}

function Panel({ admin, onClose, onLogout }: { admin: string; onClose: () => void; onLogout: () => void }) {
  const [mgr, setMgr] = useState('');
  const [shop, setShop] = useState('');
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>, ok: string) {
    setError(null); setMsg(null);
    try { await fn(); setMsg(ok); } catch (err) { setError((err as Error).message); }
  }

  const officeLink = key ? `${window.location.origin}/office?key=${encodeURIComponent(key)}` : null;

  return (
    <Shell title="Настройки" onClose={onClose}>
      <div className="admin-form">
        <div className="row">
          <label className="grow">PIN менеджеров (4–8 цифр)<input inputMode="numeric" value={mgr} onChange={(e) => setMgr(e.target.value.replace(/\D/g, '').slice(0, 8))} /></label>
          <button disabled={mgr.length < 4} onClick={() => run(() => adminApi.changePin(admin, 'manager', mgr), 'PIN менеджеров изменён. Менеджерам нужно войти заново.')}>Сменить</button>
        </div>
        <div className="row">
          <label className="grow">PIN цеха (4–8 цифр)<input inputMode="numeric" value={shop} onChange={(e) => setShop(e.target.value.replace(/\D/g, '').slice(0, 8))} /></label>
          <button disabled={shop.length < 4} onClick={() => run(() => adminApi.changePin(admin, 'shop', shop), 'PIN цеха изменён. На экране цеха нужно войти заново.')}>Сменить</button>
        </div>
        <div className="row">
          <label className="grow">Ключ экрана клиентов (16–64 символа)<input value={key} onChange={(e) => setKey(e.target.value.trim())} /></label>
          <button onClick={() => setKey(randomOfficeKey())}>Сгенерировать</button>
          <button disabled={key.length < 16} onClick={() => run(() => adminApi.changeOfficeKey(admin, key), 'Ключ изменён. Старая ссылка больше не работает. Новая ссылка ниже.')}>Сохранить</button>
        </div>
        {officeLink && <div className="small">Новая ссылка для экрана клиентов: <code className="link-code">{officeLink}</code></div>}
        {msg && <div className="ok" role="status">{msg}</div>}
        {error && <div className="error" role="alert">{error}</div>}
        <button className="ghost" onClick={onLogout}>Выйти из настроек</button>
      </div>
    </Shell>
  );
}
