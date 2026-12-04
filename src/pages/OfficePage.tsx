import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type OfficeRow, timeHM } from '../lib/queue';
import { useQueueSync, useWakeLock, useClock } from '../lib/hooks';
import { beep } from '../lib/sound';

// Экран для клиентов: без телефонов и сумм, только номер и имя
export default function OfficePage() {
  const key = new URLSearchParams(window.location.search).get('key') ?? '';
  const [rows, setRows] = useState<OfficeRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(() => localStorage.getItem('office_sound') !== '0');
  const seenReady = useRef<Set<number> | null>(null);
  const clock = useClock();
  useWakeLock();

  const load = useCallback(() => {
    if (!key) { setError('Нет ключа в адресе'); return; }
    api.officeList(key)
      .then((list) => {
        setError(null);
        setRows(list);
        const ready = new Set(list.filter((r) => r.status === 'ready').map((r) => r.number));
        if (seenReady.current) {
          const fresh = [...ready].some((n) => !seenReady.current!.has(n));
          if (fresh) beep(localStorage.getItem('office_sound') !== '0');
        }
        seenReady.current = ready;
      })
      .catch(() => setError('Неверный ключ экрана'));
  }, [key]);
  useQueueSync(load);

  useEffect(() => { localStorage.setItem('office_sound', sound ? '1' : '0'); }, [sound]);

  const preparing = rows.filter((r) => r.status !== 'ready');
  const ready = rows.filter((r) => r.status === 'ready');

  return (
    <div className="office">
      <div className="office-head">
        <div className="office-title">Ваш заказ</div>
        <div className="office-clock">{clock}</div>
        <button className="office-sound" onClick={() => setSound(!sound)} aria-pressed={sound}>Звук: {sound ? 'вкл' : 'выкл'}</button>
      </div>
      {error && <div className="office-error" role="alert">{error}</div>}
      <div className="office-cols">
        <section className="office-col">
          <h2>Готовится</h2>
          {preparing.length === 0 && <div className="office-empty">Пусто</div>}
          {preparing.map((r) => (
            <div key={r.number} className="office-item">№ {r.number} · {r.first_name} <span className="office-time">до {timeHM(r.deadline)}</span></div>
          ))}
        </section>
        <section className="office-col office-col-ready">
          <h2>✅ Готов</h2>
          {ready.length === 0 && <div className="office-empty">Пока никого</div>}
          {ready.map((r) => (
            <div key={r.number} className="office-item office-item-ready">№ {r.number} · {r.first_name}</div>
          ))}
        </section>
      </div>
    </div>
  );
}
