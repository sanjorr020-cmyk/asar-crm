import { Link } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import PinGate from '../components/PinGate';
import { api, type Order, minutesAgo, formatAge, timeHM, URGENCY_LABEL } from '../lib/queue';
import { useQueueSync, useWakeLock, useClock } from '../lib/hooks';
import { beep } from '../lib/sound';

const UNDO_SECONDS = 60;

export default function ShopPage() {
  return (
    <PinGate title="Экран цеха" storageKey="shop_pin" remember check={(p) => api.shopList(p).then(() => undefined)}>
      {(pin) => <Shop pin={pin} />}
    </PinGate>
  );
}

function Shop({ pin }: { pin: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [today, setToday] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ id: string; label: string; left: number } | null>(null);
  const seenUrgent = useRef<Set<string> | null>(null);
  const clock = useClock();
  useWakeLock();

  const load = useCallback(() => {
    Promise.all([api.shopList(pin), api.shopToday(pin)])
      .then(([list, count]) => {
        setOrders(list);
        setToday(count);
        // звук при новом срочном заказе (на первом открытии звук не играем)
        const urgentNow = new Set(list.filter((o) => o.urgency !== 'normal').map((o) => o.id));
        if (seenUrgent.current) {
          const fresh = [...urgentNow].some((id) => !seenUrgent.current!.has(id));
          if (fresh) beep(localStorage.getItem('shop_sound') !== '0');
        }
        seenUrgent.current = urgentNow;
      })
      .catch((e: Error) => setError(e.message));
  }, [pin]);
  useQueueSync(load);

  // Обратный отсчёт кнопки «Отменить»
  useEffect(() => {
    if (!undo) return;
    if (undo.left <= 0) { setUndo(null); return; }
    const t = window.setTimeout(() => setUndo((u) => (u ? { ...u, left: u.left - 1 } : u)), 1000);
    return () => window.clearTimeout(t);
  }, [undo]);

  async function move(o: Order, to: 'in_work' | 'ready') {
    setError(null);
    try {
      await api.shopSet(pin, o.id, to);
      setUndo({ id: o.id, label: `№${o.number} · ${to === 'in_work' ? 'в работе' : 'готов'}`, left: UNDO_SECONDS });
      load();
    } catch (err) { setError((err as Error).message); }
  }

  async function doUndo() {
    if (!undo) return;
    try { await api.shopUndo(pin, undo.id); setUndo(null); load(); }
    catch (err) { setError((err as Error).message); setUndo(null); }
  }

  const queue = orders.filter((o) => o.status === 'in_queue' || o.status === 'in_work');

  return (
    <div className="shop">
      <div className="shop-head">
        <div className="shop-title">Цех</div>
        <Link to="/" className="shop-back">К разделам</Link>
        <div className="shop-clock">{clock}</div>
      </div>
      {error && <div className="shop-error" role="alert">{error}</div>}
      {queue.length === 0 && <div className="shop-empty">Очередь пуста</div>}
      {queue.map((o, i) => {
        const dl = new Date(o.deadline).getTime();
        const late = dl < Date.now();
        const soon = !late && dl - Date.now() < 60 * 60 * 1000;
        return (
          <div key={o.id} className={`shop-row ${o.urgency === 'very_urgent' || late ? 'shop-danger' : o.urgency === 'urgent' ? 'shop-warn' : ''}`}>
            <div className="shop-pos">{i + 1}</div>
            <div className="shop-info">
              <div className="shop-name">№{o.number} · {o.client_name} <span className="shop-urg">{URGENCY_LABEL[o.urgency]}</span></div>
              <div className="shop-meta meta-row"><span>{o.ceilings_count} шт</span><span>{o.area_m2} м²</span><span>до {timeHM(o.deadline)}</span>{(soon || late) && <span className="shop-soon">срок близко!</span>}</div>
              {o.comment && <div className="shop-comment">{o.comment}</div>}
              <div className="shop-timer">висит {formatAge(minutesAgo(o.created_at))}</div>
            </div>
            <div className="shop-actions">
              {o.status === 'in_queue' && <button className="shop-btn" onClick={() => move(o, 'in_work')}>В работе</button>}
              {o.status === 'in_work' && <button className="shop-btn shop-btn-ok" onClick={() => move(o, 'ready')}>Готово</button>}
            </div>
          </div>
        );
      })}
      {undo && (
        <div className="shop-undo" role="status">
          <span>{undo.label}</span>
          <button onClick={doUndo}>Отменить ({undo.left} с)</button>
        </div>
      )}
      <div className="shop-foot">Сегодня готово: {today} потолков</div>
    </div>
  );
}
