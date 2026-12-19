create unique index if not exists players_username_case_insensitive_unique
on public.players (lower(btrim(username)));

alter table public.players replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'players'
  ) then
    alter publication supabase_realtime add table public.players;
  end if;
end
$$;

create or replace function public.is_username_available(candidate_username text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and btrim(coalesce(candidate_username, '')) ~ '^[A-Za-z0-9_-]{3,24}$'
    and not exists (
      select 1
      from public.players
      where lower(btrim(username)) = lower(btrim(coalesce(candidate_username, '')))
        and user_id <> auth.uid()
    );
$$;

create or replace function public.rename_player(new_username text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_name text := btrim(coalesce(new_username, ''));
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'AUTH_REQUIRED';
  end if;

  if clean_name !~ '^[A-Za-z0-9_-]{3,24}$' then
    raise exception using errcode = '22023', message = 'INVALID_USERNAME';
  end if;

  update public.players
  set username = clean_name
  where user_id = auth.uid();

  if not found then
    raise exception using errcode = 'P0002', message = 'PLAYER_NOT_FOUND';
  end if;

  return clean_name;
exception
  when unique_violation then
    raise exception using errcode = '23505', message = 'USERNAME_TAKEN';
end;
$$;

revoke all on function public.is_username_available(text) from public;
revoke all on function public.rename_player(text) from public;
grant execute on function public.is_username_available(text) to authenticated;
grant execute on function public.rename_player(text) to authenticated;
