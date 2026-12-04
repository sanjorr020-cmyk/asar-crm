import { useState } from 'react';
import { astanaDeadline, type Order, type OrderInput, type Urgency, URGENCY_LABEL } from '../lib/queue';

function todayAstana(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Almaty' });
}
function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Almaty' });
}
function dateOf(iso: string): string {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Almaty' });
}

export default function OrderModal({ order, onSave, onClose }: {
  order: Order | null;
  onSave: (o: OrderInput) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(order?.client_name ?? '');
  const [phone, setPhone] = useState(order?.client_phone ?? '');
  const [count, setCount] = useState(String(order?.ceilings_count ?? 1));
  const [area, setArea] = useState(String(order?.area_m2 ?? ''));
  const [date, setDate] = useState(order ? dateOf(order.deadline) : todayAstana());
  const [time, setTime] = useState(order ? timeOf(order.deadline) : '17:00');
  const [urgency, setUrgency] = useState<Urgency>(order?.urgency ?? 'normal');
  const [comment, setComment] = useState(order?.comment ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const c = Number(count);
    const a = Number(area || 0);
    if (name.trim().length < 1) { setError('Укажите имя клиента'); return; }
    if (!Number.isInteger(c) || c < 1) { setError('Количество потолков — целое число от 1'); return; }
    if (!Number.isFinite(a) || a < 0) { setError('Площадь — число от 0'); return; }
    if (phone && !/^\+?[0-9]{10,15}$/.test(phone.replace(/[\s()-]/g, ''))) { setError('Телефон: 10–15 цифр'); return; }
    setBusy(true);
    try {
      await onSave({ name: name.trim(), phone: phone.replace(/[\s()-]/g, ''), count: c, area: a, deadline: astanaDeadline(date, time), urgency, comment: comment.trim() });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={order ? 'Редактирование заказа' : 'Новый заказ'} onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{order ? `Заказ №${order.number}` : 'Новый заказ'}</h2>
        <div className="grid2">
          <label>Клиент<input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} required /></label>
          <label>Телефон<input value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} placeholder="необязательно" /></label>
          <label>Потолков, шт<input value={count} inputMode="numeric" onChange={(e) => setCount(e.target.value)} required /></label>
          <label>Площадь, м²<input value={area} inputMode="decimal" onChange={(e) => setArea(e.target.value)} /></label>
          <label>Дата сдачи<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>Время<input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></label>
        </div>
        <label>Срочность
          <select value={urgency} onChange={(e) => setUrgency(e.target.value as Urgency)}>
            {(Object.keys(URGENCY_LABEL) as Urgency[]).map((u) => <option key={u} value={u}>{URGENCY_LABEL[u]}</option>)}
          </select>
        </label>
        <label>Комментарий<textarea value={comment} maxLength={500} rows={2} onChange={(e) => setComment(e.target.value)} placeholder="например: белый матовый, клиент приедет в 15:00" /></label>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="row end">
          <button type="button" className="ghost" onClick={onClose}>Отмена</button>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </form>
    </div>
  );
}
