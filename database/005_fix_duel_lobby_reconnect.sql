-- Members who refresh or reopen a party link during a match were rejected
-- with lobby_not_found. join_duel_lobby raised that whenever status <> 'open',
-- and the check ran before the "already a member" check.
--
-- Existing members of an in_match lobby now receive the same lobby snapshot
-- get_duel_lobby already returns (including status and match_id). Non-members
-- get match_in_progress instead of being told the code does not exist.
-- Leaving other open lobbies, nickname rules, capacity, and re-joining an
-- open lobby are unchanged.
--
-- Based on the production definition of public.join_duel_lobby(text, text)
-- as of 2026-12-09. Same signature. Safe to run once (CREATE OR REPLACE).
-- Apply to production after merge. Do not run this from the app.

create or replace function public.join_duel_lobby(p_code text, p_nickname text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := public._duel_require_user();
  v_lobby public.duel_lobbies%rowtype;
  v_target uuid;
  v_other uuid;
  v_ids uuid[];
  v_c1 integer;
  v_c2 integer;
  v_total integer;
  v_team smallint;
  v_anonymous boolean;
  v_member boolean;
  v_name text := null;
  v_blocked text[] := array['admin', 'moderator', 'idolguessr', 'official', 'anonymous', 'null', 'guest'];
begin
  select id into v_target
  from public.duel_lobbies
  where code = upper(btrim(coalesce(p_code, '')));
  if v_target is null then
    raise exception 'lobby_not_found';
  end if;
  select coalesce(array_agg(m.lobby_id), '{}') || v_target into v_ids
  from public.duel_lobby_members m
  join public.duel_lobbies l on l.id = m.lobby_id
  where m.user_id = v_uid and l.status = 'open';
  perform public._duel_lock_lobbies(v_ids);
  for v_other in
    select m.lobby_id
    from public.duel_lobby_members m
    join public.duel_lobbies l on l.id = m.lobby_id
    where m.user_id = v_uid and l.status = 'open' and m.lobby_id <> v_target
  loop
    perform public._duel_drop_member(v_other, v_uid);
    perform public._duel_broadcast(
      'duel-lobby:' || v_other::text,
      'lobby_updated',
      jsonb_build_object('lobby', public._duel_lobby_json(v_other))
    );
  end loop;
  select * into v_lobby from public.duel_lobbies where id = v_target;
  v_member := exists (
    select 1 from public.duel_lobby_members
    where lobby_id = v_target and user_id = v_uid
  );
  -- A match that is already running is not an open lobby, but the people who
  -- were in it must be able to get the snapshot (status + match_id) back.
  if v_lobby.status = 'in_match' then
    if not v_member then
      raise exception 'match_in_progress';
    end if;
  elsif v_lobby.status <> 'open' or v_lobby.expires_at <= now() then
    raise exception 'lobby_not_found';
  end if;
  select coalesce(is_anonymous, true) into v_anonymous
  from auth.users
  where id = v_uid;
  if coalesce(v_anonymous, true) and (not v_member or btrim(coalesce(p_nickname, '')) <> '') then
    v_name := btrim(coalesce(p_nickname, ''));
    if v_name = '' then
      raise exception 'nickname_required';
    end if;
    if v_name !~ '^[A-Za-z0-9_]{3,20}$' then
      raise exception 'invalid_nickname';
    end if;
    if lower(v_name) = any (v_blocked) then
      raise exception 'nickname_blocked';
    end if;
    if exists (
      select 1 from public.duel_lobby_members
      where lobby_id = v_target
        and user_id <> v_uid
        and lower(nickname) = lower(v_name)
    ) then
      raise exception 'nickname_taken';
    end if;
  end if;
  if v_member then
    if v_name is not null then
      update public.duel_lobby_members
      set nickname = v_name
      where lobby_id = v_target and user_id = v_uid;
      perform public._duel_broadcast(
        'duel-lobby:' || v_target::text,
        'lobby_updated',
        jsonb_build_object('lobby', public._duel_lobby_json(v_target))
      );
    end if;
    return public._duel_lobby_json(v_target);
  end if;
  select count(*) filter (where team = 1), count(*) filter (where team = 2), count(*)
  into v_c1, v_c2, v_total
  from public.duel_lobby_members
  where lobby_id = v_target;
  if v_total >= coalesce((v_lobby.config->>'max_players')::integer, 20) then
    raise exception 'lobby_full';
  end if;
  v_team := case when v_c1 <= v_c2 then 1 else 2 end;
  delete from public.duel_queue where user_id = v_uid;
  insert into public.duel_lobby_members (lobby_id, user_id, team, nickname)
  values (v_target, v_uid, v_team, v_name);
  perform public._duel_broadcast(
    'duel-lobby:' || v_target::text,
    'lobby_updated',
    jsonb_build_object('lobby', public._duel_lobby_json(v_target))
  );
  return public._duel_lobby_json(v_target);
end;
$function$;

-- CREATE OR REPLACE keeps existing grants. Restate them so a fresh database
-- matches production: authenticated and service_role only, not PUBLIC / anon.
revoke all on function public.join_duel_lobby(text, text) from public;
grant execute on function public.join_duel_lobby(text, text) to authenticated;
grant execute on function public.join_duel_lobby(text, text) to service_role;
