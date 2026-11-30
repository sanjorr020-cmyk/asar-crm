import { supabase } from './supabase';

export type Funnel = { id: string; kind: string; name: string };
export type Stage = {
  id: string;
  funnel_id: string;
  key: string;
  name: string;
  sort: number;
  is_success: boolean;
  is_failure: boolean;
  required: string[];
  color: string;
};

export async function loadFunnels(): Promise<Funnel[]> {
  const { data, error } = await supabase.from('funnels').select('id, kind, name').is('deleted_at', null).order('sort');
  if (error) throw error;
  return (data as Funnel[]) ?? [];
}

export async function loadStages(funnelId: string): Promise<Stage[]> {
  const { data, error } = await supabase
    .from('funnel_stages')
    .select('id, funnel_id, key, name, sort, is_success, is_failure, required, color')
    .eq('funnel_id', funnelId)
    .is('deleted_at', null)
    .order('sort');
  if (error) throw error;
  return (data as Stage[]) ?? [];
}

// Подписи обязательных полей этапа для сообщений
export const REQUIRED_LABELS: Record<string, string> = {
  address: 'адрес объекта',
  measurement: 'проведённый замер',
  estimate: 'смета',
  prepayment: 'предоплата',
  act: 'подписанный акт',
  paid: 'полная оплата',
};
