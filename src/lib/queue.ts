import { supabase } from './supabase';

export type Urgency = 'normal' | 'urgent' | 'very_urgent';
export type Status = 'in_queue' | 'in_work' | 'ready' | 'done' | 'cancelled';

export type Order = {
  id: string;
  number: number;
  client_name: string;
  client_phone: string | null;
  ceilings_count: number;
  area_m2: number;
  deadline: string;
  urgency: Urgency;
  comment: string | null;
  status: Status;
  queue_position: number;
  created_at: string;
  in_work_at: string | null;
  ready_at: string | null;
};

export type OfficeRow = { number: number; first_name: string; status: Status; deadline: string; ready_at: string | null };

export const URGENCY_LABEL: Record<Urgency, string> = {
  normal: 'Обычный',
  urgent: 'Срочно',
  very_urgent: 'Очень срочно',
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export type OrderInput = {
  name: string;
  phone: string;
  count: number;
  area: number;
  deadline: string; // ISO
  urgency: Urgency;
  comment: string;
};

export const api = {
  managerList: (pin: string) => rpc<Order[]>('manager_list', { p_pin: pin }),
  managerCreate: (pin: string, o: OrderInput) =>
    rpc<Order>('manager_create', { p_pin: pin, p_name: o.name, p_phone: o.phone, p_count: o.count, p_area: o.area, p_deadline: o.deadline, p_urgency: o.urgency, p_comment: o.comment }),
  managerUpdate: (pin: string, id: string, o: OrderInput) =>
    rpc<void>('manager_update', { p_pin: pin, p_id: id, p_name: o.name, p_phone: o.phone, p_count: o.count, p_area: o.area, p_deadline: o.deadline, p_urgency: o.urgency, p_comment: o.comment }),
  managerReorder: (pin: string, ids: string[]) => rpc<void>('manager_reorder', { p_pin: pin, p_ids: ids }),
  managerCancel: (pin: string, id: string) => rpc<void>('manager_cancel', { p_pin: pin, p_id: id }),
  managerDone: (pin: string, id: string) => rpc<void>('manager_done', { p_pin: pin, p_id: id }),
  shopList: (pin: string) => rpc<Order[]>('shop_list', { p_pin: pin }),
  shopSet: (pin: string, id: string, to: 'in_work' | 'ready') => rpc<void>('shop_set', { p_pin: pin, p_id: id, p_to: to }),
  shopUndo: (pin: string, id: string) => rpc<void>('shop_undo', { p_pin: pin, p_id: id }),
  shopToday: (pin: string) => rpc<number>('shop_today', { p_pin: pin }),
  officeList: (key: string) => rpc<OfficeRow[]>('office_list', { p_key: key }),
};

// Часовой пояс Астаны (UTC+5, без перехода на летнее время)
export function astanaDeadline(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:00`).toISOString();
}

export function timeHM(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Almaty' });
}

export function minutesAgo(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

// Длительность для людей: «42 мин», «18 ч 5 мин», «2 дн 3 ч».
export function formatAge(minutes: number): string {
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return h ? `${days} дн ${h} ч` : `${days} дн`;
}

// Настройки администратора
export const adminApi = {
  setupNeeded: () => rpc<boolean>('admin_setup_needed', {}),
  firstSetup: (pin: string) => rpc<void>('admin_first_setup', { p_pin: pin }),
  verify: (pin: string) => rpc<boolean>('admin_verify', { p_pin: pin }),
  changePin: (admin: string, role: 'manager' | 'shop', pin: string) => rpc<void>('settings_change_pin', { p_admin: admin, p_role: role, p_new: pin }),
  changeOfficeKey: (admin: string, key: string) => rpc<void>('settings_change_office_key', { p_admin: admin, p_new: key }),
};

// Случайный ключ экрана клиентов (латиница, цифры, - и _)
export function randomOfficeKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
