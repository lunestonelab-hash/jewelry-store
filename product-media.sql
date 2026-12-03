-- LUNÉ: додаткова галерея фото та відео товарів. Виконати один раз у Supabase SQL Editor.
-- Перед запуском перевірте, що products.id і admin_users.user_id мають тип uuid.
create table if not exists public.product_media (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.products(id) on delete cascade,
 url text not null,
 media_type text not null check(media_type in ('image','video')),
 sort_order integer not null default 0,
 is_primary boolean not null default false,
 created_at timestamptz not null default now()
);
create index if not exists product_media_product_sort_idx on public.product_media(product_id,sort_order);
alter table public.product_media enable row level security;
drop policy if exists "Public can view product media" on public.product_media;
create policy "Public can view product media" on public.product_media for select using(true);
drop policy if exists "Authenticated admins can manage product media" on public.product_media;
create policy "Authenticated admins can manage product media" on public.product_media for all to authenticated
using(exists(select 1 from public.admin_users au where au.user_id=auth.uid()))
with check(exists(select 1 from public.admin_users au where au.user_id=auth.uid()));
insert into public.product_media(product_id,url,media_type,sort_order,is_primary)
select p.id,p.image_url,'image',0,true from public.products p
where p.image_url is not null and btrim(p.image_url)<>''
and not exists(select 1 from public.product_media pm where pm.product_id=p.id and pm.url=p.image_url);
-- У Storage bucket product-images дозволити MIME: image/jpeg, image/png, image/webp,
-- video/mp4, video/webm. Для відео ліміт завантаження в коді: 30 МБ.
