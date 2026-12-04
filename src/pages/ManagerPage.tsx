import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PinGate from '../components/PinGate';
import OrderModal from '../components/OrderModal';
import { api, type Order, type OrderInput, URGENCY_LABEL, timeHM } from '../lib/queue';
import { useQueueSync } from '../lib/hooks';
import AdminSettings from '../components/AdminSettings';

export default function ManagerPage() {
  return (
    <PinGate title="Очередь заказов: менеджер" storageKey="manager_pin" remember check={(p) => api.managerList(p).then(() => undefined)}>
      {(pin) => <Manager pin={pin} />}
    </PinGate>
  );
}

function rowClass(o: Order): string {
  if (o.urgency === 'very_urgent' || new Date(o.deadline).getTime() < Date.now()) return 'row-danger';
  if (o.urgency === 'urgent') return 'row-warn';
  return 'row-normal';
}

function Manager({ pin }: { pin: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [editing, setEditing] = useState<Order | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const load = useCallback(() => {
    api.managerList(pin).then(setOrders).catch((e: Error) => setError(e.message));
  }, [pin]);
  useQueueSync(load);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const queue = orders.filter((o) => o.status === 'in_queue' || o.status === 'in_work');
  const ready = orders.filter((o) => o.status === 'ready');

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const oldIndex = queue.findIndex((o) => o.id === e.active.id);
    const newIndex = queue.findIndex((o) => o.id === e.over!.id);
    const next = arrayMove(queue, oldIndex, newIndex);
    setOrders([...next, ...orders.filter((o) => o.status !== 'in_queue' && o.status !== 'in_work')]);
    try {
      await api.managerReorder(pin, next.map((o) => o.id));
    } catch (err) { setError((err as Error).message); load(); }
  }

  async function act(fn: () => Promise<void>) {
    setError(null);
    try { await fn(); load(); } catch (err) { setError((err as Error).message); }
  }

  async function save(input: OrderInput) {
    if (editing && editing !== 'new') await api.managerUpdate(pin, editing.id, input);
    else await api.managerCreate(pin, input);
    load();
  }

  return (
    <div className="mgr">
      <div className="page-head">
        <h1>Очередь заказов</h1>
        <Link to="/" className="small">К разделам</Link>
        <div className="spacer" />
        <button onClick={() => setSettingsOpen(true)}>Настройки</button>
        <button className="primary" onClick={() => setEditing('new')}>+ Новый заказ</button>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      <section className="card">
        <h2>Готовые ({ready.length})</h2>
        {ready.length === 0 && <div className="muted">Готовых заказов нет</div>}
        {ready.map((o) => (
          <div key={o.id} className="ready-row">
            <div><b>№{o.number}</b> · {o.client_name} · {o.ceilings_count} шт</div>
            <div className="row">
              <button className="primary" onClick={() => act(() => api.managerDone(pin, o.id))}>Выдан</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Очередь ({queue.length}) <span className="muted small">перетащите, чтобы поменять порядок</span></h2>
        {queue.length === 0 && <div className="muted">Очередь пуста</div>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={queue.map((o) => o.id)} strategy={verticalListSortingStrategy}>
            {queue.map((o, i) => (
              <Row key={o.id} order={o} index={i} onEdit={() => setEditing(o)} onCancel={() => act(() => api.managerCancel(pin, o.id))} />
            ))}
          </SortableContext>
        </DndContext>
      </section>

      {settingsOpen && <AdminSettings onClose={() => setSettingsOpen(false)} />}
      {editing && <OrderModal order={editing === 'new' ? null : editing} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Row({ order: o, index, onEdit, onCancel }: { order: Order; index: number; onEdit: () => void; onCancel: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: o.id });
  return (
    <div ref={setNodeRef} className={`qrow ${rowClass(o)} ${isDragging ? 'dragging' : ''}`} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button className="drag-handle" aria-label="Перетащить" {...attributes} {...listeners}>⋮⋮</button>
      <div className="qmain">
        <div><b>{index + 1}. №{o.number} · {o.client_name}</b> <span className="urg-label small">{URGENCY_LABEL[o.urgency]}</span></div>
        <div className="small meta-row"><span>{o.ceilings_count} шт</span><span>{o.area_m2} м²</span><span>до {timeHM(o.deadline)}</span>{o.status === 'in_work' && <span>в работе</span>}</div>
        {o.comment && <div className="small muted">{o.comment}</div>}
      </div>
      <div className="row">
        <button onClick={onEdit}>Изменить</button>
        <button className="ghost" onClick={onCancel}>Отменить</button>
      </div>
    </div>
  );
}
