-- CLAUMINE database and access rules
-- Run this entire script in Supabase Dashboard -> SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.apps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Tools','Productivity','Entertainment','Games','Other')),
  version text,
  description text not null,
  icon_url text,
  apk_path text not null,
  apk_url text not null,
  file_size bigint,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.apps enable row level security;

-- Each new authenticated account gets a non-admin profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, is_admin)
  values (new.id, false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Users can read only their own profile. Admin status cannot be changed by clients.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
for select to authenticated using (auth.uid() = id);

-- Public visitors can read published apps; admins can read all apps.
drop policy if exists "Public reads published apps" on public.apps;
create policy "Public reads published apps" on public.apps
for select using (
  is_published = true
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
);

drop policy if exists "Admins insert apps" on public.apps;
create policy "Admins insert apps" on public.apps
for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "Admins update apps" on public.apps;
create policy "Admins update apps" on public.apps
for update to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "Admins delete apps" on public.apps;
create policy "Admins delete apps" on public.apps
for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- Create a PUBLIC bucket so published APK links can be downloaded.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apk-files', 'apk-files', true, 52428800, array['application/vnd.android.package-archive','application/octet-stream'])
on conflict (id) do update set public = true, file_size_limit = 52428800,
  allowed_mime_types = array['application/vnd.android.package-archive','application/octet-stream'];

-- Public downloads; only admins can upload or delete.
drop policy if exists "Public can download APKs" on storage.objects;
create policy "Public can download APKs" on storage.objects
for select to public using (bucket_id = 'apk-files');

drop policy if exists "Admins upload APKs" on storage.objects;
create policy "Admins upload APKs" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'apk-files'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
);

drop policy if exists "Admins delete APKs" on storage.objects;
create policy "Admins delete APKs" on storage.objects
for delete to authenticated
using (
  bucket_id = 'apk-files'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
);

-- IMPORTANT: After creating your account in Authentication -> Users,
-- copy its UUID and run this ONE command to grant admin access:
-- update public.profiles set is_admin = true where id = 'PASTE-YOUR-USER-UUID-HERE';
