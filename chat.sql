-- BHK2 Mambo private direct messaging and private image attachments.
-- Run this script in the existing Supabase project used by the website.

create extension if not exists pgcrypto;

-- The existing players table remains the source of display names and avatar paths.
-- Chat users can read only the public profile columns needed by the chat UI.
alter table public.players enable row level security;
revoke select on table public.players from anon, authenticated;
grant select (user_id, username, avatar_path) on table public.players to authenticated;
drop policy if exists players_read_for_bhk2_chat on public.players;
create policy players_read_for_bhk2_chat
on public.players
for select
to authenticated
using (auth.uid() is not null);

create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  participant_low uuid not null references auth.users(id) on delete cascade,
  participant_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_conversations_distinct_participants check (participant_low < participant_high),
  constraint chat_conversations_unique_pair unique (participant_low, participant_high)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text,
  image_path text,
  created_at timestamptz not null default now(),
  constraint chat_messages_content_length check (content is null or char_length(content) <= 2000),
  constraint chat_messages_content_or_image check (
    nullif(btrim(coalesce(content, '')), '') is not null or image_path is not null
  )
);

create index if not exists chat_messages_conversation_created_idx
on public.chat_messages (conversation_id, created_at);

create index if not exists chat_conversations_low_idx
on public.chat_conversations (participant_low, updated_at desc);

create index if not exists chat_conversations_high_idx
on public.chat_conversations (participant_high, updated_at desc);

alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

revoke all on table public.chat_conversations from anon, authenticated;
revoke all on table public.chat_messages from anon, authenticated;
grant select on table public.chat_conversations to authenticated;
grant select, insert on table public.chat_messages to authenticated;

drop policy if exists chat_conversations_read_own on public.chat_conversations;
create policy chat_conversations_read_own
on public.chat_conversations
for select
to authenticated
using (auth.uid() = participant_low or auth.uid() = participant_high);

drop policy if exists chat_messages_read_member on public.chat_messages;
create policy chat_messages_read_member
on public.chat_messages
for select
to authenticated
using (
  exists (
    select 1
    from public.chat_conversations c
    where c.id = chat_messages.conversation_id
      and (auth.uid() = c.participant_low or auth.uid() = c.participant_high)
  )
);

drop policy if exists chat_messages_insert_as_self on public.chat_messages;
create policy chat_messages_insert_as_self
on public.chat_messages
for insert
to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1
    from public.chat_conversations c
    where c.id = chat_messages.conversation_id
      and (auth.uid() = c.participant_low or auth.uid() = c.participant_high)
  )
  and (
    image_path is null
    or image_path like conversation_id::text || '/' || auth.uid()::text || '/%'
  )
);

create or replace function public.get_or_create_direct_chat(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_low uuid;
  v_high uuid;
  v_conversation_id uuid;
begin
  if v_me is null then
    raise exception using errcode = '28000', message = 'AUTH_REQUIRED';
  end if;

  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception using errcode = '22023', message = 'INVALID_CHAT_TARGET';
  end if;

  if not exists (select 1 from public.players where user_id = v_me)
     or not exists (select 1 from public.players where user_id = p_other_user_id) then
    raise exception using errcode = 'P0002', message = 'PLAYER_NOT_FOUND';
  end if;

  if v_me < p_other_user_id then
    v_low := v_me;
    v_high := p_other_user_id;
  else
    v_low := p_other_user_id;
    v_high := v_me;
  end if;

  insert into public.chat_conversations (participant_low, participant_high)
  values (v_low, v_high)
  on conflict (participant_low, participant_high)
  do update set updated_at = public.chat_conversations.updated_at
  returning id into v_conversation_id;

  return v_conversation_id;
end;
$$;

revoke all on function public.get_or_create_direct_chat(uuid) from public;
grant execute on function public.get_or_create_direct_chat(uuid) to authenticated;

-- Private image bucket. Each uploaded object is stored under:
-- conversation_uuid/auth_user_uuid/random_filename.ext
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-attachments',
  'chat-attachments',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists chat_attachments_read_members on storage.objects;
create policy chat_attachments_read_members
on storage.objects
for select
to authenticated
using (
  bucket_id = 'chat-attachments'
  and exists (
    select 1
    from public.chat_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (auth.uid() = c.participant_low or auth.uid() = c.participant_high)
  )
);

drop policy if exists chat_attachments_upload_own on storage.objects;
create policy chat_attachments_upload_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'chat-attachments'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1
    from public.chat_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (auth.uid() = c.participant_low or auth.uid() = c.participant_high)
  )
);

drop policy if exists chat_attachments_delete_own on storage.objects;
create policy chat_attachments_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'chat-attachments'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1
    from public.chat_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (auth.uid() = c.participant_low or auth.uid() = c.participant_high)
  )
);

alter table public.players replica identity full;
alter table public.chat_messages replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'players'
  ) then
    alter publication supabase_realtime add table public.players;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end
$$;

-- Remove the old username-changing RPCs while preserving players.username.
drop function if exists public.is_username_available(text);
drop function if exists public.rename_player(text);
