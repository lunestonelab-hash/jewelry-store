-- LUNÉ: журнал змін статусів замовлень.
-- Міграція також гарантує, що адміністратор має право оновлювати замовлення.

create or replace function public.is_lune_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
grant execute on function public.is_lune_admin() to authenticated;
grant select, update on public.orders to authenticated;

drop policy if exists "LUNÉ admins update orders" on public.orders;
create policy "LUNÉ admins update orders" on public.orders
  for update to authenticated
  using (public.is_lune_admin())
  with check (public.is_lune_admin());
-- Запусти цей файл один раз у Supabase → SQL Editor → New query → Run.

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);

create index if not exists order_status_history_order_changed_idx
  on public.order_status_history (order_id, changed_at desc);

alter table public.order_status_history enable row level security;

grant select on public.order_status_history to authenticated;

drop policy if exists "LUNÉ admins read order status history" on public.order_status_history;
create policy "LUNÉ admins read order status history"
  on public.order_status_history
  for select to authenticated
  using (public.is_lune_admin());

create or replace function public.log_lune_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status then
    insert into public.order_status_history (order_id, old_status, new_status, changed_at, changed_by)
    values (new.id, old.status, new.status, now(), auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists lune_order_status_history_trigger on public.orders;
create trigger lune_order_status_history_trigger
  after update of status on public.orders
  for each row execute function public.log_lune_order_status_change();
