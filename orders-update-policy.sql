-- Дозволити адміністратору змінювати статуси замовлень.
-- Запустити один раз у Supabase → SQL Editor.
grant update on table public.orders to authenticated;

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders
for update to authenticated
using (exists (
  select 1 from public.admin_users where user_id = auth.uid()
))
with check (exists (
  select 1 from public.admin_users where user_id = auth.uid()
));
