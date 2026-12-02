-- LUNÉ: дозвіл адміністраторам змінювати статус замовлення.
-- Запустити один раз у Supabase Dashboard → SQL Editor → New query → Run.

create or replace function public.is_lune_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

grant execute on function public.is_lune_admin() to authenticated;
grant select, update on table public.orders to authenticated;

drop policy if exists "Admins update orders" on public.orders;
drop policy if exists "LUNÉ admins update orders" on public.orders;

create policy "LUNÉ admins update orders"
on public.orders
for update
to authenticated
using (public.is_lune_admin())
with check (public.is_lune_admin());
