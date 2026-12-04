-- Очередь заказов Asar. Схема очереди: таблицы, PIN-коды, функции, Realtime.
-- Применено в Supabase как миграции service_queue_schema, service_queue_undo_order_fix,
-- service_queue_admin_settings, service_queue_admin_verify. CRM-таблицы удалены.

-- Настройки: PIN-коды и ключ экрана хранятся только как хеш (bcrypt)
create table queue_settings (key text primary key, value text not null, updated_at timestamptz not null default now());
alter table queue_settings enable row level security;

create table orders (
  id uuid primary key default gen_random_uuid(),
  number serial,
  client_name text not null check (char_length(client_name) between 1 and 100),
  client_phone text check (client_phone is null or client_phone ~ '^\+?[0-9]{10,15}$'),
  ceilings_count int not null check (ceilings_count between 1 and 200),
  area_m2 numeric(8,2) not null default 0 check (area_m2 >= 0),
  deadline timestamptz not null,
  urgency text not null default 'normal' check (urgency in ('normal','urgent','very_urgent')),
  comment text check (comment is null or char_length(comment) <= 500),
  status text not null default 'in_queue' check (status in ('in_queue','in_work','ready','done','cancelled')),
  queue_position int not null default 0,
  created_at timestamptz not null default now(),
  in_work_at timestamptz,
  ready_at timestamptz,
  done_at timestamptz,
  updated_at timestamptz not null default now()
);
create index orders_status_pos_idx on orders(status, queue_position);

create table order_events (
  id bigserial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  action text not null,
  from_status text,
  to_status text,
  created_at timestamptz not null default now()
);
alter table orders enable row level security;
alter table order_events enable row level security;
revoke all on orders, order_events, queue_settings from anon, authenticated;

create or replace function queue_check(p_role text, p_pin text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from queue_settings s where s.key = p_role and s.value = extensions.crypt(p_pin, s.value))
$$;

create or replace function queue_urgency_rank(u text) returns int
language sql immutable as $$ select case u when 'very_urgent' then 3 when 'urgent' then 2 else 1 end $$;

-- Уведомление экранов через Realtime (без данных клиентов)
create or replace function queue_notify() returns trigger language plpgsql security definer set search_path = public, realtime as $$
begin
  perform realtime.send(jsonb_build_object('at', now()), 'changed', 'queue', false);
  return null;
end $$;
create trigger orders_notify after insert or update or delete on orders for each row execute function queue_notify();

-- Менеджер
create or replace function manager_list(p_pin text) returns setof orders
language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  return query select * from orders where status in ('in_queue','in_work','ready') order by (status = 'ready') desc, queue_position, deadline;
end $$;

create or replace function manager_create(p_pin text, p_name text, p_phone text, p_count int, p_area numeric, p_deadline timestamptz, p_urgency text, p_comment text)
returns orders language plpgsql security definer set search_path = public as $$
declare rank int := queue_urgency_rank(p_urgency); target int; new_row orders;
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  select min(queue_position) into target from orders o
    where o.status = 'in_queue'
      and (queue_urgency_rank(o.urgency) < rank or (queue_urgency_rank(o.urgency) = rank and o.deadline > p_deadline));
  if target is null then select coalesce(max(queue_position), 0) + 1 into target from orders where status = 'in_queue'; end if;
  update orders set queue_position = queue_position + 1 where status = 'in_queue' and queue_position >= target;
  insert into orders (client_name, client_phone, ceilings_count, area_m2, deadline, urgency, comment, queue_position)
    values (p_name, nullif(p_phone, ''), p_count, p_area, p_deadline, p_urgency, nullif(p_comment, ''), target)
    returning * into new_row;
  insert into order_events (order_id, action, to_status) values (new_row.id, 'created', 'in_queue');
  return new_row;
end $$;

create or replace function manager_reorder(p_pin text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare i int;
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  for i in 1..coalesce(array_length(p_ids, 1), 0) loop
    update orders set queue_position = i, updated_at = now() where id = p_ids[i] and status = 'in_queue';
  end loop;
end $$;

create or replace function manager_update(p_pin text, p_id uuid, p_name text, p_phone text, p_count int, p_area numeric, p_deadline timestamptz, p_urgency text, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  update orders set client_name = p_name, client_phone = nullif(p_phone, ''), ceilings_count = p_count, area_m2 = p_area,
    deadline = p_deadline, urgency = p_urgency, comment = nullif(p_comment, ''), updated_at = now()
    where id = p_id and status in ('in_queue','in_work','ready');
end $$;

create or replace function manager_cancel(p_pin text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare old_status text;
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  select status into old_status from orders where id = p_id and status in ('in_queue','in_work','ready') for update;
  if old_status is null then return; end if;
  update orders set status = 'cancelled', updated_at = now() where id = p_id;
  insert into order_events (order_id, action, from_status, to_status) values (p_id, 'cancelled', old_status, 'cancelled');
end $$;

create or replace function manager_done(p_pin text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  update orders set status = 'done', done_at = now(), updated_at = now() where id = p_id and status = 'ready';
  insert into order_events (order_id, action, from_status, to_status) values (p_id, 'issued', 'ready', 'done');
end $$;

-- Цех
create or replace function shop_list(p_pin text) returns setof orders
language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('shop', p_pin) then raise exception 'Неверный PIN'; end if;
  return query select * from orders where status in ('in_queue','in_work') order by (status = 'in_work') desc, queue_position, deadline;
end $$;

create or replace function shop_set(p_pin text, p_id uuid, p_to text) returns void
language plpgsql security definer set search_path = public as $$
declare cur text;
begin
  if not queue_check('shop', p_pin) then raise exception 'Неверный PIN'; end if;
  select status into cur from orders where id = p_id for update;
  if p_to = 'in_work' and cur = 'in_queue' then
    update orders set status = 'in_work', in_work_at = now(), updated_at = now() where id = p_id;
  elsif p_to = 'ready' and cur = 'in_work' then
    update orders set status = 'ready', ready_at = now(), updated_at = now() where id = p_id;
  else
    raise exception 'Нельзя перевести из статуса % в %', cur, p_to;
  end if;
  insert into order_events (order_id, action, from_status, to_status) values (p_id, p_to, cur, p_to);
end $$;

-- Отмена нажатия в течение 1 минуты (последнее событие по номеру)
create or replace function shop_undo(p_pin text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ev order_events;
begin
  if not queue_check('shop', p_pin) then raise exception 'Неверный PIN'; end if;
  select * into ev from order_events where order_id = p_id and action in ('in_work','ready') order by id desc limit 1;
  if ev.id is null or ev.created_at < now() - interval '60 seconds' then raise exception 'Отменить можно в течение минуты'; end if;
  update orders set status = ev.from_status,
    in_work_at = case when ev.from_status = 'in_queue' then null else in_work_at end,
    ready_at = null, updated_at = now()
    where id = p_id and status = ev.to_status;
  insert into order_events (order_id, action, from_status, to_status) values (p_id, 'undo', ev.to_status, ev.from_status);
end $$;

create or replace function shop_today(p_pin text) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('shop', p_pin) then raise exception 'Неверный PIN'; end if;
  return coalesce((select sum(ceilings_count) from orders
    where status in ('ready','done') and ready_at >= (date_trunc('day', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty')), 0);
end $$;

-- Экран клиентов: только номер и имя
create or replace function office_list(p_key text) returns table (number int, first_name text, status text, deadline timestamptz, ready_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from queue_settings s where s.key = 'office' and s.value = extensions.crypt(p_key, s.value)) then
    raise exception 'Неверный ключ экрана';
  end if;
  return query select o.number, split_part(o.client_name, ' ', 1), o.status, o.deadline, o.ready_at
    from orders o where o.status in ('in_queue','in_work','ready')
    order by (o.status = 'ready') desc, o.ready_at desc nulls last, o.queue_position;
end $$;

-- Настройки администратора: первый вход, смена PINов и ключа экрана
create or replace function admin_setup_needed() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select not exists (select 1 from queue_settings where key = 'admin')
$$;

create or replace function admin_first_setup(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if exists (select 1 from queue_settings where key = 'admin') then raise exception 'PIN администратора уже задан'; end if;
  if p_pin !~ '^[0-9]{6,12}$' then raise exception 'PIN администратора: от 6 до 12 цифр'; end if;
  insert into queue_settings (key, value) values ('admin', extensions.crypt(p_pin, extensions.gen_salt('bf')));
end $$;

create or replace function admin_check(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not queue_check('admin', p_pin) then raise exception 'Неверный PIN администратора'; end if;
end $$;

create or replace function admin_verify(p_pin text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select queue_check('admin', p_pin)
$$;

create or replace function settings_change_pin(p_admin text, p_role text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_admin);
  if p_role not in ('manager','shop') then raise exception 'Неизвестная роль'; end if;
  if p_new !~ '^[0-9]{4,8}$' then raise exception 'PIN: от 4 до 8 цифр'; end if;
  update queue_settings set value = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now() where key = p_role;
end $$;

create or replace function settings_change_office_key(p_admin text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_admin);
  if p_new !~ '^[A-Za-z0-9_-]{16,64}$' then raise exception 'Ключ: от 16 до 64 латинских букв, цифр, - или _'; end if;
  update queue_settings set value = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now() where key = 'office';
end $$;

-- Права на функции: вызывать могут все, внутри проверка PIN
revoke execute on function queue_notify(), queue_urgency_rank(text), queue_check(text,text), admin_check(text) from public, anon, authenticated;
grant execute on function manager_list(text), manager_create(text,text,text,int,numeric,timestamptz,text,text),
  manager_reorder(text,uuid[]), manager_update(text,uuid,text,text,int,numeric,timestamptz,text,text), manager_cancel(text,uuid),
  manager_done(text,uuid), shop_list(text), shop_set(text,uuid,text), shop_undo(text,uuid), shop_today(text), office_list(text),
  admin_setup_needed(), admin_first_setup(text), admin_verify(text), settings_change_pin(text,text,text),
  settings_change_office_key(text,text) to anon, authenticated;

-- PIN-коды и ключ НЕ записываются сюда. Первичную настройку делают через раздел «Настройки»:
-- первый вход администратора задаёт свой PIN; PIN менеджеров, цеха и ключ экрана задаются через «Настройки».
