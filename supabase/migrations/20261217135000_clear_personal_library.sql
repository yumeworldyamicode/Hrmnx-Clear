-- Clear personal imports, folders, releases and artist identities.
create table if not exists public.clear_user_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create table if not exists public.clear_user_releases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  release_type text not null check (release_type in ('album','single','ep')),
  cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.clear_user_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  artists text[] not null default '{}',
  cover_url text,
  audio_path text,
  source_type text not null default 'upload' check (source_type in ('upload','youtube')),
  youtube_url text,
  lyrics_lrc text,
  folder_id uuid references public.clear_user_folders(id) on delete set null,
  release_id uuid references public.clear_user_releases(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((source_type = 'upload' and audio_path is not null) or (source_type = 'youtube' and youtube_url is not null))
);
create table if not exists public.clear_user_artists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  slug text not null,
  artist_type text not null default 'soloist' check (artist_type in ('soloist','group','producer')),
  bio text not null default '',
  avatar_url text,
  banner_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, slug)
);
create table if not exists public.clear_user_artist_subunits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_artist_id uuid not null references public.clear_user_artists(id) on delete cascade,
  name text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);
create table if not exists public.clear_user_artist_aliases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_id uuid not null references public.clear_user_artists(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.clear_user_playlists
  add column if not exists is_public boolean not null default false;

do $$
declare t text;
begin
  foreach t in array array['clear_user_folders','clear_user_releases','clear_user_imports','clear_user_artists','clear_user_artist_subunits','clear_user_artist_aliases'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Users manage their own %1$s" on public.%1$I', t);
    execute format('create policy "Users manage their own %1$s" on public.%1$I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.clear_user_playlists enable row level security;
drop policy if exists "Anyone can discover public Clear playlists" on public.clear_user_playlists;
create policy "Anyone can discover public Clear playlists"
  on public.clear_user_playlists for select to anon, authenticated
  using (is_public = true);
grant select on public.clear_user_playlists to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
 ('clear-user-audio','clear-user-audio',false,52428800,array['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/flac','audio/aac','audio/ogg']),
 ('clear-user-artwork','clear-user-artwork',true,12582912,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users upload their Clear audio" on storage.objects;
create policy "Users upload their Clear audio" on storage.objects for insert to authenticated
with check (bucket_id = 'clear-user-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users read their Clear audio" on storage.objects;
create policy "Users read their Clear audio" on storage.objects for select to authenticated
using (bucket_id = 'clear-user-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users delete their Clear audio" on storage.objects;
create policy "Users delete their Clear audio" on storage.objects for delete to authenticated
using (bucket_id = 'clear-user-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users upload their Clear artwork" on storage.objects;
create policy "Users upload their Clear artwork" on storage.objects for insert to authenticated
with check (bucket_id = 'clear-user-artwork' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users update their Clear artwork" on storage.objects;
create policy "Users update their Clear artwork" on storage.objects for update to authenticated
using (bucket_id = 'clear-user-artwork' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'clear-user-artwork' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Public reads Clear user artwork" on storage.objects;
create policy "Public reads Clear user artwork" on storage.objects for select to anon, authenticated
using (bucket_id = 'clear-user-artwork');

-- Custom artist identities and personal releases can be viewed through public profile URLs.
alter table public.clear_user_artists add column if not exists is_public boolean not null default true;
alter table public.clear_user_releases add column if not exists artist_id uuid references public.clear_user_artists(id) on delete set null;
alter table public.clear_user_releases add column if not exists is_public boolean not null default true;

drop policy if exists "Public can view Clear custom artists" on public.clear_user_artists;
create policy "Public can view Clear custom artists" on public.clear_user_artists
  for select to anon, authenticated using (is_public = true);
drop policy if exists "Public can view Clear custom releases" on public.clear_user_releases;
create policy "Public can view Clear custom releases" on public.clear_user_releases
  for select to anon, authenticated using (is_public = true);
drop policy if exists "Public can view subunits of public Clear artists" on public.clear_user_artist_subunits;
create policy "Public can view subunits of public Clear artists" on public.clear_user_artist_subunits
  for select to anon, authenticated using (
    exists (select 1 from public.clear_user_artists a where a.id = parent_artist_id and a.is_public = true)
  );
drop policy if exists "Public can view aliases of public Clear artists" on public.clear_user_artist_aliases;
create policy "Public can view aliases of public Clear artists" on public.clear_user_artist_aliases
  for select to anon, authenticated using (
    exists (select 1 from public.clear_user_artists a where a.id = artist_id and a.is_public = true)
  );
grant select on public.clear_user_artists, public.clear_user_releases, public.clear_user_artist_subunits, public.clear_user_artist_aliases to anon, authenticated;
