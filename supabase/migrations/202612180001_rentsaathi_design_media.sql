-- RentSaathi website design/media manager.
-- Additive only: does not modify SABKAAM Jobs tables or existing marketplace records.
create table if not exists public.rentsaathi_site_settings (
  id text primary key default 'homepage' check (id = 'homepage'),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.rentsaathi_site_settings enable row level security;
drop policy if exists "RentSaathi settings are publicly readable" on public.rentsaathi_site_settings;
create policy "RentSaathi settings are publicly readable"
  on public.rentsaathi_site_settings for select to anon, authenticated using (true);
drop policy if exists "RentSaathi admins manage settings" on public.rentsaathi_site_settings;
create policy "RentSaathi admins manage settings"
  on public.rentsaathi_site_settings for all to authenticated
  using (public.is_sabkaam_admin()) with check (public.is_sabkaam_admin());
grant select on public.rentsaathi_site_settings to anon, authenticated;
grant insert, update, delete on public.rentsaathi_site_settings to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rentsaathi-media', 'rentsaathi-media', true, 10485760,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "RentSaathi media is publicly readable" on storage.objects;
create policy "RentSaathi media is publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'rentsaathi-media');
drop policy if exists "RentSaathi admins upload media" on storage.objects;
create policy "RentSaathi admins upload media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'rentsaathi-media' and public.is_sabkaam_admin());
drop policy if exists "RentSaathi admins update media" on storage.objects;
create policy "RentSaathi admins update media"
  on storage.objects for update to authenticated
  using (bucket_id = 'rentsaathi-media' and public.is_sabkaam_admin())
  with check (bucket_id = 'rentsaathi-media' and public.is_sabkaam_admin());
drop policy if exists "RentSaathi admins delete media" on storage.objects;
create policy "RentSaathi admins delete media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'rentsaathi-media' and public.is_sabkaam_admin());
