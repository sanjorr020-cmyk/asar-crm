-- Порядок очереди задаёт менеджер вручную (перетаскиванием).
-- Срочность больше не двигает заказы: это только подпись и цвет строки.

-- Новый заказ встаёт в конец очереди; менеджер переносит его мышкой, куда нужно.
create or replace function manager_create(p_pin text, p_name text, p_phone text, p_count int, p_area numeric, p_deadline timestamptz, p_urgency text, p_comment text)
returns orders language plpgsql security definer set search_path = public as $$
declare target int; new_row orders;
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  select coalesce(max(queue_position), 0) + 1 into target from orders where status in ('in_queue','in_work');
  insert into orders (client_name, client_phone, ceilings_count, area_m2, deadline, urgency, comment, queue_position)
    values (p_name, nullif(p_phone, ''), p_count, p_area, p_deadline, p_urgency, nullif(p_comment, ''), target)
    returning * into new_row;
  insert into order_events (order_id, action, to_status) values (new_row.id, 'created', 'in_queue');
  return new_row;
end $$;

-- Менеджер присылает весь порядок очереди (и «в очереди», и «в работе») целиком.
create or replace function manager_reorder(p_pin text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare i int;
begin
  if not queue_check('manager', p_pin) then raise exception 'Неверный PIN'; end if;
  for i in 1..coalesce(array_length(p_ids, 1), 0) loop
    update orders set queue_position = i, updated_at = now() where id = p_ids[i] and status in ('in_queue','in_work');
  end loop;
end $$;

-- Цех показывает ровно тот порядок, который задал менеджер.
create or replace function shop_list(p_pin text) returns setof orders
language plpgsql security definer set search_path = public as $$
begin
  if not queue_check('shop', p_pin) then raise exception 'Неверный PIN'; end if;
  return query select * from orders where status in ('in_queue','in_work') order by queue_position, deadline;
end $$;
