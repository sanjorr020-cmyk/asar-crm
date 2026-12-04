import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

// Экран обновляется по сообщению из базы (Realtime) и раз в 5 минут как запасной вариант.
export function useQueueSync(load: () => void) {
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    const run = () => loadRef.current();
    run();
    const channel = supabase
      .channel('queue')
      .on('broadcast', { event: 'changed' }, run)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') run();
      });
    const timer = window.setInterval(run, 5 * 60 * 1000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, []);
}

// Не даём экрану уснуть (Wake Lock). В браузерах без поддержки просто ничего не делаем.
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen');
        }
      } catch { /* нет разрешения или экономия батареи — не критично */ }
    };
    request();
    const onVis = () => { if (document.visibilityState === 'visible') request(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => undefined);
    };
  }, []);
}

// Часы (Астана): обновляются каждую секунду
export function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Almaty' });
}
