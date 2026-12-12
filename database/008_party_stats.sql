-- Separate party results from the 1v1 Duels board.
--
-- _duel_finish wrote duel_stats for every finished match, including private
-- lobbies and team games. duel_stats is now updated only for matchmaking
-- (source = 'queue'). That includes ranked queue matches, which still update
-- the ranked rating through _ranked_apply. Lobby matches, including team
-- games, update party_stats instead.
--
-- A team win counts the same way duel_stats already counted it: every player
-- on the winning team gets one win, and every player on the losing team gets
-- one loss. Players who left are included, matching the previous duel_stats
-- insert. Ranked rating, lobby reopen, and the presence heartbeat update in
-- this function are unchanged.
--
-- party_stats matches duel_stats: RLS on with no policies, grants only for
-- postgres and service_role, matches generated from wins + losses.
-- get_party_leaderboard mirrors get_duel_leaderboard.
-- merge_guest_into now folds both duel_stats and party_stats into the
-- account before the guest user is deleted.
--
-- Based on the dev definitions of _duel_finish(uuid, smallint) and
-- merge_guest_into(text). Safe to re-run. Does not rewrite existing rows;
-- 009 does the backfill.

create table if not exists public.party_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  wins integer not null default 0,
  losses integer not null default 0,
  matches integer generated always as (wins + losses) stored,
  updated_at timestamptz not null default now()
);

alter table public.party_stats enable row level security;

revoke all on table public.party_stats from public, anon, authenticated;
grant all on table public.party_stats to postgres, service_role;

create or replace function public._duel_finish(p_match uuid, p_winner smallint)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v public.duel_matches%rowtype;
  v_ranked jsonb;
begin
  select * into v from public.duel_matches where id = p_match for update;
  if not found or v.status <> 'active' then return; end if;
  if p_winner not in (1, 2) then raise exception 'match_over'; end if;
  update public.duel_matches
    set status = 'finished', winner_team = p_winner, finished_at = now()
    where id = p_match;
  if v.source = 'queue' then
    insert into public.duel_stats (user_id, wins, losses)
    select user_id,
           case when team = p_winner then 1 else 0 end,
           case when team = p_winner then 0 else 1 end
    from public.duel_match_players
    where match_id = p_match
    on conflict (user_id) do update
      set wins = public.duel_stats.wins + excluded.wins,
          losses = public.duel_stats.losses + excluded.losses,
          updated_at = now();
  elsif v.source = 'lobby' then
    insert into public.party_stats (user_id, wins, losses)
    select user_id,
           case when team = p_winner then 1 else 0 end,
           case when team = p_winner then 0 else 1 end
    from public.duel_match_players
    where match_id = p_match
    on conflict (user_id) do update
      set wins = public.party_stats.wins + excluded.wins,
          losses = public.party_stats.losses + excluded.losses,
          updated_at = now();
  end if;
  if v.ranked then
    v_ranked := public._ranked_apply(p_match, p_winner);
  end if;
  if v.lobby_id is not null then
    update public.duel_lobbies
      set status = 'open', match_id = null,
          -- party-fix: keep the lobby alive for a rematch (was closed by maintenance if created > TTL ago)
          expires_at = greatest(expires_at, now() + (((public._duel_constants())->>'lobby_ttl_minutes') || ' minutes')::interval)
      where id = v.lobby_id and status = 'in_match';
    -- party-presence: when the lobby reopens, show match participants who did not leave as offline (they must beat from the lobby page)
    update public.duel_lobby_members lm
      set last_seen_at = now() - (((public._duel_constants())->>'online_seconds') || ' seconds')::interval
      from public.duel_match_players p
      where p.match_id = p_match and p.user_id = lm.user_id and p.left_at is null
        and lm.lobby_id = v.lobby_id and lm.last_seen_at is not null;
  end if;
  perform public._duel_broadcast(
    'duel:' || p_match::text,
    'match_finished',
    jsonb_build_object(
      'winner_team', p_winner,
      'team_hp', to_jsonb(v.team_hp),
      'server_now', now(),
      'ranked', v_ranked
    )
  );
end;
$function$;

create or replace function public.get_party_leaderboard(
  p_limit integer default 50,
  p_min_matches integer default 10
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := public._duel_require_user();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_min integer := least(greatest(coalesce(p_min_matches, 10), 0), 1000);
  v_rows jsonb;
  v_me jsonb;
begin
  with ranked as (
    select s.user_id, p.nickname, p.avatar_url, s.wins, s.losses, s.matches,
      round(s.wins::numeric / s.matches, 4) as win_rate,
      row_number() over (
        order by s.wins::numeric / nullif(s.wins + s.losses, 0) desc, s.wins desc, s.updated_at asc
      ) as rank
    from public.party_stats s
    join public.profiles p on p.id = s.user_id
    join auth.users u on u.id = s.user_id
    where s.matches >= v_min and p.nickname is not null and coalesce(u.is_anonymous, false) = false
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'rank', r.rank, 'nickname', r.nickname, 'avatar_url', r.avatar_url,
    'wins', r.wins, 'losses', r.losses, 'matches', r.matches, 'win_rate', r.win_rate,
    'is_me', r.user_id = v_uid
  ) order by r.rank), '[]'::jsonb) into v_rows
  from ranked r where r.rank <= v_limit;

  select jsonb_build_object(
    'rank', ranked.rank, 'nickname', p.nickname, 'avatar_url', p.avatar_url,
    'wins', coalesce(s.wins, 0), 'losses', coalesce(s.losses, 0), 'matches', coalesce(s.matches, 0),
    'win_rate', case when coalesce(s.matches, 0) > 0 then round(s.wins::numeric / s.matches, 4) else 0 end,
    'is_me', true,
    'eligible', p.nickname is not null and coalesce(u.is_anonymous, false) = false,
    'matches_needed', greatest(0, v_min - coalesce(s.matches, 0))
  ) into v_me
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.party_stats s on s.user_id = p.id
  left join (
    select s2.user_id, row_number() over (
      order by s2.wins::numeric / nullif(s2.wins + s2.losses, 0) desc, s2.wins desc, s2.updated_at asc
    ) as rank
    from public.party_stats s2
    join public.profiles p2 on p2.id = s2.user_id
    join auth.users u2 on u2.id = s2.user_id
    where s2.matches >= v_min and p2.nickname is not null and coalesce(u2.is_anonymous, false) = false
  ) ranked on ranked.user_id = p.id
  where p.id = v_uid;
  return jsonb_build_object('rows', coalesce(v_rows, '[]'::jsonb), 'me', v_me);
end;
$function$;

revoke all on function public.get_party_leaderboard(integer, integer) from public, anon, authenticated;
grant execute on function public.get_party_leaderboard(integer, integer) to authenticated, service_role;

create or replace function public.get_my_party_stats()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'wins', coalesce(s.wins, 0),
    'losses', coalesce(s.losses, 0),
    'games', coalesce(s.matches, 0),
    'win_rate', case
      when coalesce(s.matches, 0) > 0 then round(s.wins::numeric / s.matches, 4)
      else 0
    end
  )
  from (select auth.uid() as uid) me
  left join public.party_stats s on s.user_id = me.uid
  where me.uid is not null;
$function$;

revoke all on function public.get_my_party_stats() from public, anon;
grant execute on function public.get_my_party_stats() to authenticated, service_role;

create or replace function public.merge_guest_into(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_guest uuid;
  v_guest_anon boolean;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_code is null or length(p_code) < 8 then return jsonb_build_object('merged', false); end if;
  select id into v_guest from public.profiles where merge_code = p_code and merge_code_expires > now();
  if v_guest is null or v_guest = v_uid then return jsonb_build_object('merged', false); end if;
  select is_anonymous into v_guest_anon from auth.users where id = v_guest;
  if coalesce(v_guest_anon, false) = false then return jsonb_build_object('merged', false); end if;
  insert into public.player_streaks (
    user_id, mode, difficulty, image_mode, current_streak, max_streak, total_games, total_wins,
    guess_distribution, last_played_on, imported_max_streak, leaderboard_eligible
  )
  select v_uid, mode, difficulty, image_mode, current_streak, max_streak, total_games, total_wins,
         guess_distribution, last_played_on, imported_max_streak, leaderboard_eligible
  from public.player_streaks where user_id = v_guest
  on conflict (user_id, mode, difficulty, image_mode) do update set
    current_streak = greatest(public.player_streaks.current_streak, excluded.current_streak),
    max_streak = greatest(public.player_streaks.max_streak, excluded.max_streak),
    total_games = public.player_streaks.total_games + excluded.total_games,
    total_wins = public.player_streaks.total_wins + excluded.total_wins,
    imported_max_streak = greatest(public.player_streaks.imported_max_streak, excluded.imported_max_streak),
    leaderboard_eligible = public.player_streaks.leaderboard_eligible or excluded.leaderboard_eligible,
    guess_distribution = excluded.guess_distribution,
    last_played_on = coalesce(public.player_streaks.last_played_on, excluded.last_played_on),
    updated_at = now();
  insert into public.duel_stats (user_id, wins, losses)
  select v_uid, wins, losses
  from public.duel_stats
  where user_id = v_guest
  on conflict (user_id) do update set
    wins = public.duel_stats.wins + excluded.wins,
    losses = public.duel_stats.losses + excluded.losses,
    updated_at = now();
  insert into public.party_stats (user_id, wins, losses)
  select v_uid, wins, losses
  from public.party_stats
  where user_id = v_guest
  on conflict (user_id) do update set
    wins = public.party_stats.wins + excluded.wins,
    losses = public.party_stats.losses + excluded.losses,
    updated_at = now();
  insert into public.daily_results (user_id, daily_id, guesses, status, guess_count, absent_letters)
  select v_uid, daily_id, guesses, status, guess_count, absent_letters from public.daily_results where user_id = v_guest
  on conflict (user_id, daily_id) do nothing;
  insert into public.active_games (user_id, mode, difficulty, image_mode, state)
  select v_uid, mode, difficulty, image_mode, state from public.active_games where user_id = v_guest
  on conflict (user_id, mode, difficulty, image_mode) do nothing;
  insert into public.challenge_progress (user_id, challenge_id, state)
  select v_uid, challenge_id, state from public.challenge_progress where user_id = v_guest on conflict do nothing;
  update public.feedback_tickets set user_id = v_uid where user_id = v_guest;
  update public.guess_tracking set user_id = v_uid where user_id = v_guest;
  update public.unlimited_game_tracking set user_id = v_uid where user_id = v_guest;
  update public.hangul_game_tracking set user_id = v_uid where user_id = v_guest;
  update public.challenges set user_id = v_uid where user_id = v_guest;
  update public.challenge_results set user_id = v_uid where user_id = v_guest;
  update public.profiles p set nickname = coalesce(p.nickname, g.nickname), avatar_url = coalesce(p.avatar_url, g.avatar_url)
  from public.profiles g where p.id = v_uid and g.id = v_guest;
  delete from auth.users where id = v_guest;
  return jsonb_build_object('merged', true);
end;
$function$;
