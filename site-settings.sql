-- Виконай один раз у Supabase → SQL Editor.
create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  content jsonb not null default '{}'::jsonb,
  theme jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;

drop policy if exists "Public can read published site settings" on public.site_settings;
create policy "Public can read published site settings"
on public.site_settings for select
to anon, authenticated
using (true);

drop policy if exists "Admins insert site settings" on public.site_settings;
create policy "Admins insert site settings"
on public.site_settings for insert
to authenticated
with check (exists (
  select 1 from public.admin_users where user_id = auth.uid()
));

drop policy if exists "Admins update site settings" on public.site_settings;
create policy "Admins update site settings"
on public.site_settings for update
to authenticated
using (exists (
  select 1 from public.admin_users where user_id = auth.uid()
))
with check (exists (
  select 1 from public.admin_users where user_id = auth.uid()
));

insert into public.site_settings (id, content, theme)
values (1, '{}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
