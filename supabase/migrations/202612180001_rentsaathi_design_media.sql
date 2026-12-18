-- RentSaathi-only foundation for the isolated RentSaathi Supabase project.
-- Additive and independent from the existing SABKAAM Jobs schema.

create table if not exists public.rentsaathi_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'candidate' check (role in ('candidate','employer','moderator','admin')),
  full_name text,
  phone text,
  skills text,
  preferred_work_type text,
  district text,
  state_code text,
  state_lgd_code integer,
  district_lgd_code integer,
  preferred_language text not null default 'hi',
  updated_at timestamptz not null default now()
);

alter table public.rentsaathi_profiles enable row level security;
revoke all on public.rentsaathi_profiles from anon, public;
revoke insert, update on public.rentsaathi_profiles from authenticated;
drop policy if exists "Users can read their own RentSaathi profile" on public.rentsaathi_profiles;
create policy "Users can read their own RentSaathi profile"
  on public.rentsaathi_profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists "Users can create their own RentSaathi profile" on public.rentsaathi_profiles;
create policy "Users can create their own RentSaathi profile"
  on public.rentsaathi_profiles for insert to authenticated
  with check (id = (select auth.uid()));
drop policy if exists "Users can update their own RentSaathi profile" on public.rentsaathi_profiles;
create policy "Users can update their own RentSaathi profile"
  on public.rentsaathi_profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

grant select on public.rentsaathi_profiles to authenticated;
grant insert (id, full_name, phone, skills, preferred_work_type, district, state_code, state_lgd_code, district_lgd_code, preferred_language, updated_at)
  on public.rentsaathi_profiles to authenticated;
grant update (full_name, phone, skills, preferred_work_type, district, state_code, state_lgd_code, district_lgd_code, preferred_language, updated_at)
  on public.rentsaathi_profiles to authenticated;

create or replace function public.handle_new_rentsaathi_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_role text;
begin
  requested_role := case
    when new.raw_user_meta_data ->> 'account_type' = 'employer' then 'employer'
    else 'candidate'
  end;
  insert into public.rentsaathi_profiles (id, role, full_name)
  values (new.id, requested_role, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_rentsaathi_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_rentsaathi on auth.users;
create trigger on_auth_user_created_rentsaathi
  after insert on auth.users
  for each row execute function public.handle_new_rentsaathi_user();

create table if not exists public.rentsaathi_site_settings (
  id text primary key default 'homepage' check (id = 'homepage'),
  settings jsonb not null default jsonb_build_object(
    'images', '{}'::jsonb,
    'heroTitle', 'What do you need?',
    'heroSubtitle', 'Find it. Buy it. Rent it.',
    'heroDescription', 'Find what you need. Sell what you no longer need. Discover homes, vehicles, furniture, shops, equipment and more—all in one place.',
    'heroKicker', 'RENTSAATHI · INDIA-WIDE MARKETPLACE',
    'primaryColor', '#174638',
    'accentColor', '#e9c879',
    'heroOverlay', 72
  ),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.rentsaathi_site_settings enable row level security;
drop policy if exists "RentSaathi settings are publicly readable" on public.rentsaathi_site_settings;
create policy "RentSaathi settings are publicly readable"
  on public.rentsaathi_site_settings for select to anon, authenticated
  using (true);
drop policy if exists "RentSaathi admins manage settings" on public.rentsaathi_site_settings;
create policy "RentSaathi admins manage settings"
  on public.rentsaathi_site_settings for all to authenticated
  using (
    exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  )
  with check (
    exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );
grant select on public.rentsaathi_site_settings to anon, authenticated;
grant insert, update, delete on public.rentsaathi_site_settings to authenticated;

insert into public.rentsaathi_site_settings (id)
values ('homepage')
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rentsaathi-media', 'rentsaathi-media', true, 10485760,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "RentSaathi media is publicly readable" on storage.objects;
create policy "RentSaathi media is publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'rentsaathi-media');

drop policy if exists "RentSaathi admins upload media" on storage.objects;
create policy "RentSaathi admins upload media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'rentsaathi-media'
    and exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

drop policy if exists "RentSaathi admins update media" on storage.objects;
create policy "RentSaathi admins update media"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'rentsaathi-media'
    and exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  )
  with check (
    bucket_id = 'rentsaathi-media'
    and exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

drop policy if exists "RentSaathi admins delete media" on storage.objects;
create policy "RentSaathi admins delete media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'rentsaathi-media'
    and exists (select 1 from public.rentsaathi_profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );
