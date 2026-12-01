-- 1) Створи таблиці та правила доступу, запустивши цей SQL у Supabase → SQL Editor.
-- 2) Створи адміністратора в Supabase → Authentication → Users → Add user.
-- 3) Скопіюй його User UID і виконай окремий INSERT нижче, підставивши UID.
-- 4) Створи Storage bucket з назвою product-images і познач його Public.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  price numeric(12,2) not null check (price >= 0),
  category text default '',
  image_url text default '',
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  delivery_address text not null,
  comment text default '',
  items jsonb not null,
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Адміністратор може прочитати лише власний запис у списку адміністраторів.
drop policy if exists "Admin can read own admin record" on public.admin_users;
create policy "Admin can read own admin record" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Усі відвідувачі бачать лише товари, позначені як доступні.
drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products" on public.products
for select to anon, authenticated using (available = true or exists (
  select 1 from public.admin_users where user_id = auth.uid()
));

-- Лише доданий адміністратор може створювати, змінювати та видаляти товари.
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
for all to authenticated
using (exists (select 1 from public.admin_users where user_id = auth.uid()))
with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

-- Покупці можуть створювати замовлення без входу.
drop policy if exists "Anyone can place an order" on public.orders;
create policy "Anyone can place an order" on public.orders
for insert to anon, authenticated with check (
  length(trim(customer_name)) > 0
  and length(trim(phone)) > 0
  and length(trim(delivery_address)) > 0
);

-- Перегляд замовлень доступний лише адміністратору.
drop policy if exists "Admins read orders" on public.orders;
create policy "Admins read orders" on public.orders
for select to authenticated
using (exists (select 1 from public.admin_users where user_id = auth.uid()));

-- Політики для фото в Storage. Спочатку створи bucket product-images як Public.
drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images" on storage.objects
for select to public using (bucket_id = 'product-images');

drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = auth.uid())
);

drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects
for update to authenticated using (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = auth.uid())
) with check (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = auth.uid())
);

drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects
for delete to authenticated using (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = auth.uid())
);

-- Після створення користувача-адміністратора виконай окремо:
-- insert into public.admin_users (user_id) values ('ВСТАВТЕ-USER-UID');
