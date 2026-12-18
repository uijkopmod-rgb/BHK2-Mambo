-- BHK2 Mambo avatar system
-- Run this entire file once in Supabase Dashboard > SQL Editor > New query.
-- This creates public player profiles and a public avatar bucket.

create table if not exists public.players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  avatar_path text,
  created_at timestamptz not null default now(),
  constraint players_username_format check (username ~ '^BHK-[0-9]{6}$')
);

create index if not exists players_username_search_idx on public.players (username);

alter table public.players enable row level security;

revoke all on table public.players from anon, authenticated;
grant select on table public.players to anon, authenticated;
grant insert (user_id, username) on table public.players to authenticated;
grant update (avatar_path) on table public.players to authenticated;

drop policy if exists "Public can view player profiles" on public.players;
create policy "Public can view player profiles"
on public.players for select
to anon, authenticated
using (true);

drop policy if exists "Anonymous players create their own profile" on public.players;
create policy "Anonymous players create their own profile"
on public.players for insert
to authenticated
with check (
  auth.uid() = user_id
  and auth.jwt() ->> 'is_anonymous' = 'true'
);

drop policy if exists "Players update only their own avatar path" on public.players;
create policy "Players update only their own avatar path"
on public.players for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'player-avatars',
  'player-avatars',
  true,
  3145728,
  array['image/webp']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Players upload avatar files into their own folder" on storage.objects;
create policy "Players upload avatar files into their own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'player-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and storage.extension(name) = 'webp'
);

drop policy if exists "Players delete only their own avatar files" on storage.objects;
create policy "Players delete only their own avatar files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'player-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);
