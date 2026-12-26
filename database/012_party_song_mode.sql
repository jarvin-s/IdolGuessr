-- 012_party_song_mode.sql
-- Adds Song mode to party/duel lobbies: config, round tracks, guesses, and scoring.
-- Visual, Classic, ranked queue, host rules, and duel cron are unchanged.
-- Apply to the target database after merge. Do not run this from the app.

begin;

alter table public.duel_matches
    drop constraint if exists duel_matches_game_mode_check,
    add constraint duel_matches_game_mode_check
        check (game_mode = any (array['visual'::text, 'classic'::text, 'unshuffled'::text, 'song'::text]));

alter table public.duel_matches
    add column if not exists used_track_ids bigint[] not null default '{}'::bigint[];

alter table public.duel_rounds
    alter column idol_id drop not null;

alter table public.duel_rounds
    add column if not exists track_id bigint references public.music_tracks (id);

alter table public.duel_rounds
    drop constraint if exists duel_rounds_answer_check,
    add constraint duel_rounds_answer_check
        check (
            (idol_id is not null and track_id is null)
            or (idol_id is null and track_id is not null)
        );

create index if not exists duel_rounds_track_id_idx
    on public.duel_rounds (track_id)
    where track_id is not null;

create or replace function public._duel_normalize_config(p_config jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v jsonb := coalesce(p_config, '{}'::jsonb);
  v_mode text := coalesce(v->>'game_mode', 'visual');
  v_image text := coalesce(v->>'image_mode', 'pixelated');
  v_group text := coalesce(v->>'group', 'both');
  v_bad boolean;
  v_gens integer[];
  v_song_groups text[];
  v_max_players integer;
  v_round_seconds integer;
  v_max_guesses integer;
  v_c jsonb := public._duel_constants();
begin
  if coalesce(v->>'ranked', 'false') = 'true' then
    return jsonb_build_object(
      'ranked', true,
      'game_mode', 'visual',
      'image_mode', 'pixelated',
      'group', 'both',
      'gens', to_jsonb(array[2, 3, 4, 5]),
      'song_groups', '[]'::jsonb,
      'max_players', 2,
      'round_seconds', (v_c->>'round_seconds')::integer,
      'max_guesses', (v_c->>'max_guesses')::integer
    );
  end if;

  if v_mode not in ('visual', 'classic', 'unshuffled', 'song')
     or v_image not in ('pixelated', 'zoom')
     or v_group not in ('boy-group', 'girl-group', 'both') then
    raise exception 'invalid_config';
  end if;

  if not v ? 'gens' or v->'gens' is null then
    v_gens := array[2, 3, 4, 5];
  elsif jsonb_typeof(v->'gens') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'gens') as gens(elem)
      where jsonb_typeof(elem) <> 'number'
         or (elem #>> '{}')::integer not in (2, 3, 4, 5)
    ) into v_bad;
    if coalesce(v_bad, true) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct (elem #>> '{}')::integer order by (elem #>> '{}')::integer), '{}')
      into v_gens
    from jsonb_array_elements(v->'gens') as gens(elem);
    if coalesce(cardinality(v_gens), 0) = 0 then
      raise exception 'invalid_config';
    end if;
  end if;

  if not v ? 'song_groups' or v->'song_groups' is null then
    v_song_groups := '{}';
  elsif jsonb_typeof(v->'song_groups') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'song_groups') as groups(elem)
      where jsonb_typeof(elem) <> 'string'
         or length(btrim(elem #>> '{}')) = 0
         or length(elem #>> '{}') > 120
    ) into v_bad;
    if coalesce(v_bad, false) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct btrim(elem #>> '{}') order by btrim(elem #>> '{}')), '{}')
      into v_song_groups
    from jsonb_array_elements(v->'song_groups') as groups(elem);
    if coalesce(cardinality(v_song_groups), 0) > 400 then
      raise exception 'invalid_config';
    end if;
  end if;

  begin
    v_max_players := coalesce((v->>'max_players')::integer, 20);
    v_round_seconds := coalesce((v->>'round_seconds')::integer, 0);
    if v_mode = 'classic' then
      v_max_guesses := coalesce((v->>'max_guesses')::integer, 8);
    elsif v_mode = 'song' then
      v_max_guesses := 5;
    else
      v_max_guesses := coalesce((v->>'max_guesses')::integer, 6);
    end if;
  exception
    when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'invalid_config';
  end;

  if v_max_players < 2 or v_max_players > 20
     or v_round_seconds not in (0, 20, 30, 45, 60) then
    raise exception 'invalid_config';
  end if;

  if v_mode = 'classic' then
    if v_max_guesses not in (4, 6, 8, 10) then
      raise exception 'invalid_config';
    end if;
  elsif v_mode = 'song' then
    v_max_guesses := 5;
  elsif v_max_guesses not in (4, 6) then
    raise exception 'invalid_config';
  end if;

  return jsonb_build_object(
    'ranked', false,
    'game_mode', v_mode,
    'image_mode', v_image,
    'group', v_group,
    'gens', to_jsonb(v_gens),
    'song_groups', to_jsonb(v_song_groups),
    'max_players', v_max_players,
    'round_seconds', v_round_seconds,
    'max_guesses', v_max_guesses
  );
end;
$function$;

create or replace function public._duel_pick_song(p_config jsonb, p_exclude bigint[])
returns bigint
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id bigint;
  v_groups text[];
begin
  select coalesce(array_agg(value), '{}')
    into v_groups
  from jsonb_array_elements_text(coalesce(p_config->'song_groups', '[]'::jsonb)) as picked(value);

  select t.id into v_id
  from public.music_tracks t
  where t.in_song
    and t.playable
    and t.preview_url is not null
    and (
      coalesce(cardinality(v_groups), 0) = 0
      or coalesce(t.group_name, t.artist_name) = any (v_groups)
    )
    and (
      p_exclude is null
      or coalesce(cardinality(p_exclude), 0) = 0
      or not (t.id = any (p_exclude))
    )
  order by random()
  limit 1;

  if v_id is null then
    select t.id into v_id
    from public.music_tracks t
    where t.in_song
      and t.playable
      and t.preview_url is not null
      and (
        coalesce(cardinality(v_groups), 0) = 0
        or coalesce(t.group_name, t.artist_name) = any (v_groups)
      )
    order by random()
    limit 1;
  end if;

  if v_id is null then
    raise exception 'not_enough_songs';
  end if;
  return v_id;
end;
$function$;

create or replace function public._duel_song_clip(p_track_id bigint)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case
    when t.id is null then null
    else jsonb_build_object(
      'preview_url', t.preview_url,
      'clip_start_ms', t.clip_start_ms
    )
  end
  from public.music_tracks t
  where t.id = p_track_id;
$function$;

create or replace function public._duel_song_reveal(p_track_id bigint)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case
    when t.id is null then null
    else jsonb_build_object(
      'preview_url', t.preview_url,
      'clip_start_ms', t.clip_start_ms,
      'title', t.title,
      'artist', t.artist_name,
      'artwork_url', t.artwork_url,
      'track_view_url', t.track_view_url
    )
  end
  from public.music_tracks t
  where t.id = p_track_id;
$function$;

create or replace function public._duel_create_round(p_match uuid, p_round integer, p_starts_at timestamp with time zone)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_match public.duel_matches%rowtype;
  v_idol integer;
  v_track bigint;
  v_deadline timestamptz;
  v_mult numeric(4,2);
  v_seconds numeric;
begin
  select * into v_match from public.duel_matches where id = p_match;
  if v_match.game_mode not in ('visual', 'classic', 'song') then
    raise exception 'invalid_config';
  end if;
  v_seconds := coalesce(nullif(v_match.config->>'round_seconds', '')::numeric, 0);
  if v_seconds <= 0 then
    v_deadline := p_starts_at + interval '12 hours';
  else
    v_deadline := p_starts_at + (v_seconds || ' seconds')::interval;
  end if;
  v_mult := case when p_round <= 3 then 1.00 else (1.0 + 0.5 * (p_round - 3))::numeric(4,2) end;

  if v_match.game_mode = 'song' then
    v_track := public._duel_pick_song(v_match.config, v_match.used_track_ids);
    insert into public.duel_rounds (match_id, round_no, idol_id, track_id, starts_at, base_deadline, deadline, multiplier)
    values (p_match, p_round, null, v_track, p_starts_at, v_deadline, v_deadline, v_mult);
    update public.duel_matches set used_track_ids = used_track_ids || v_track where id = p_match;
  else
    v_idol := public._duel_pick_idol(v_match.config, v_match.used_idol_ids);
    insert into public.duel_rounds (match_id, round_no, idol_id, starts_at, base_deadline, deadline, multiplier)
    values (p_match, p_round, v_idol, p_starts_at, v_deadline, v_deadline, v_mult);
    update public.duel_matches set used_idol_ids = used_idol_ids || v_idol where id = p_match;
  end if;

  insert into public.duel_guesses (match_id, round_no, user_id)
  select p_match, p_round, user_id from public.duel_match_players
  where match_id = p_match and left_at is null;  -- party-fix: players who left get no row
end;
$function$;

create or replace function public._duel_round_json(p_match uuid, p_round integer, p_uid uuid, p_blank_mine boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_round public.duel_rounds%rowtype;
  v_mode text := 'visual';
  v_max integer := (public._duel_constants()->>'max_guesses')::integer;
  v_guesses text[] := '{}';
  v_done boolean := false;
  v_feedback jsonb := '[]'::jsonb;
  v_done_ids jsonb := '[]'::jsonb;
  v_correct_ids jsonb := '[]'::jsonb;
  v_json jsonb;
begin
  select m.game_mode,
         coalesce(nullif(m.config->>'max_guesses', '')::integer, v_max)
    into v_mode, v_max
  from public.duel_matches m
  where m.id = p_match;

  select * into v_round
  from public.duel_rounds
  where match_id = p_match and round_no = p_round;
  if not found then
    return null;
  end if;

  if not p_blank_mine and p_uid is not null then
    select g.guesses, g.done, g.feedback
      into v_guesses, v_done, v_feedback
    from public.duel_guesses g
    where g.match_id = p_match and g.round_no = p_round and g.user_id = p_uid;

    select coalesce(jsonb_agg(user_id), '[]'::jsonb) into v_done_ids
    from public.duel_guesses
    where match_id = p_match and round_no = p_round and done;

    select coalesce(jsonb_agg(user_id), '[]'::jsonb) into v_correct_ids
    from public.duel_guesses
    where match_id = p_match and round_no = p_round and correct_at is not null;
  end if;

  v_json := jsonb_build_object(
    'round_no', v_round.round_no,
    'starts_at', v_round.starts_at,
    'deadline', v_round.deadline,
    'multiplier', v_round.multiplier,
    'idol', case
      when v_mode in ('classic', 'song') then null
      else public._duel_public_idol(v_round.idol_id)
    end,
    'song', case
      when v_mode = 'song' then public._duel_song_clip(v_round.track_id)
      else null
    end,
    'my_guesses', to_jsonb(coalesce(v_guesses, '{}'::text[])),
    'my_done', coalesce(v_done, false),
    'max_guesses', case
      when v_mode = 'classic' then to_jsonb(null::integer)
      when v_mode = 'song' then to_jsonb(5)
      else to_jsonb(v_max)
    end,
    'players_done', v_done_ids,
    'correct_players', v_correct_ids
  );

  if v_mode in ('classic', 'song') then
    v_json := v_json || jsonb_build_object('my_feedback', coalesce(v_feedback, '[]'::jsonb));
  end if;

  return v_json;
end;
$function$;

create or replace function public._duel_resolve(p_match uuid, p_round integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_match public.duel_matches%rowtype;
  v_round public.duel_rounds%rowtype;
  v_c jsonb := public._duel_constants();
  v_s1 integer := 0;
  v_s2 integer := 0;
  v_damage integer := 0;
  v_damaged smallint;
  v_hp integer[];
  v_winner smallint;
  v_answer text;
  v_scores jsonb;
  v_gap integer;
  v_next jsonb;
  v_song jsonb;
begin
  select * into v_match from public.duel_matches where id = p_match for update;
  if not found then raise exception 'not_member'; end if;
  select * into v_round from public.duel_rounds where match_id = p_match and round_no = p_round for update;
  if not found then raise exception 'round_not_active'; end if;
  if v_round.resolved_at is not null or v_match.status <> 'active' or v_match.current_round <> p_round then
    return public._duel_state(p_match, auth.uid());
  end if;
  select coalesce(max(g.score) filter (where p.team = 1), 0),
         coalesce(max(g.score) filter (where p.team = 2), 0)
    into v_s1, v_s2
  from public.duel_guesses g
  join public.duel_match_players p on p.match_id = g.match_id and p.user_id = g.user_id
  where g.match_id = p_match and g.round_no = p_round;
  if v_s1 = v_s2 then
    v_damage := 0;
    v_damaged := null;
  elsif v_s1 > v_s2 then
    v_damage := round((v_s1 - v_s2) * v_round.multiplier)::integer;
    v_damaged := 2;
  else
    v_damage := round((v_s2 - v_s1) * v_round.multiplier)::integer;
    v_damaged := 1;
  end if;
  v_hp := v_match.team_hp;
  if v_damaged is not null then
    v_hp[v_damaged] := greatest(0, v_hp[v_damaged] - v_damage);
  end if;
  if v_match.game_mode = 'song' then
    v_song := public._duel_song_reveal(v_round.track_id);
    v_answer := concat_ws(' - ', v_song->>'title', v_song->>'artist');
  else
    select u.name into v_answer from public.unlimited_images u where u.id = v_round.idol_id;
  end if;
  select coalesce(jsonb_object_agg(user_id::text, score), '{}'::jsonb) into v_scores
  from public.duel_guesses
  where match_id = p_match and round_no = p_round;
  update public.duel_rounds
    set team_scores = array[v_s1, v_s2], damage = v_damage, damaged_team = v_damaged, resolved_at = now()
  where match_id = p_match and round_no = p_round;
  update public.duel_matches set team_hp = v_hp where id = p_match;
  if v_hp[1] <= 0 then
    v_winner := 2;
  elsif v_hp[2] <= 0 then
    v_winner := 1;
  elsif p_round >= (v_c->>'max_rounds')::integer then
    v_winner := case when v_hp[1] >= v_hp[2] then 1::smallint else 2::smallint end;
  end if;
  if v_winner is null then
    v_gap := (v_c->>'intermission_seconds')::integer + (v_c->>'countdown_seconds')::integer;
    perform public._duel_create_round(p_match, p_round + 1, now() + (v_gap || ' seconds')::interval);
    update public.duel_matches set current_round = p_round + 1 where id = p_match;
    v_next := public._duel_round_json(p_match, p_round + 1, null, true);
  end if;
  perform public._duel_broadcast(
    'duel:' || p_match::text,
    'round_resolved',
    jsonb_build_object(
      'result', jsonb_build_object(
        'round_no', p_round,
        'answer', v_answer,
        'team_scores', jsonb_build_array(v_s1, v_s2),
        'player_scores', v_scores,
        'damage', v_damage,
        'damaged_team', v_damaged,
        'team_hp', to_jsonb(v_hp),
        'multiplier', v_round.multiplier,
        'idol', case when v_match.game_mode = 'song' then null else public._duel_public_idol(v_round.idol_id) end,
        'song', case when v_match.game_mode = 'song' then v_song else null end
      ),
      'next_round', v_next,
      'server_now', now()
    )
  );
  if v_winner is not null then
    perform public._duel_finish(p_match, v_winner);
  end if;
  return public._duel_state(p_match, auth.uid());
end;
$function$;

create or replace function public._duel_state(p_match uuid, p_uid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v public.duel_matches%rowtype;
  v_players jsonb;
  v_team smallint;
  v_last public.duel_rounds%rowtype;
  v_answer text;
  v_player_scores jsonb;
  v_last_json jsonb := null;
  v_stats jsonb := null;
  v_song jsonb;
begin
  select * into v from public.duel_matches where id = p_match;
  if not found then
    raise exception 'not_member';
  end if;
  select team into v_team
  from public.duel_match_players
  where match_id = p_match and user_id = p_uid;
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', user_id,
    'team', team,
    'nickname', nickname,
    'avatar_url', avatar_url,
    'left', left_at is not null,
    'ready', ready_at is not null,
    'online', case when left_at is not null then false else public._duel_member_online(last_seen_at) end,
    'last_seen_at', last_seen_at
  ) order by team, nickname), '[]'::jsonb)
  into v_players
  from public.duel_match_players
  where match_id = p_match;
  select * into v_last
  from public.duel_rounds
  where match_id = p_match and resolved_at is not null
  order by round_no desc
  limit 1;
  if v_last.round_no is not null then
    if v.game_mode = 'song' then
      v_song := public._duel_song_reveal(v_last.track_id);
      v_answer := concat_ws(' - ', v_song->>'title', v_song->>'artist');
    else
      select u.name into v_answer from public.unlimited_images u where u.id = v_last.idol_id;
    end if;
    select coalesce(jsonb_object_agg(g.user_id::text, g.score), '{}'::jsonb)
    into v_player_scores
    from public.duel_guesses g
    where g.match_id = p_match and g.round_no = v_last.round_no;
    v_last_json := jsonb_build_object(
      'round_no', v_last.round_no,
      'answer', v_answer,
      'team_scores', to_jsonb(v_last.team_scores),
      'player_scores', v_player_scores,
      'damage', coalesce(v_last.damage, 0),
      'damaged_team', v_last.damaged_team,
      'team_hp', to_jsonb(v.team_hp),
      'multiplier', v_last.multiplier,
      'idol', case when v.game_mode = 'song' then null else public._duel_public_idol(v_last.idol_id) end,
      'song', case when v.game_mode = 'song' then v_song else null end
    );
  end if;
  if v.status <> 'active' then
    select coalesce(jsonb_object_agg(s.user_id::text, jsonb_build_object(
      'correct', s.correct,
      'avg_seconds', s.avg_seconds
    )), '{}'::jsonb)
    into v_stats
    from (
      select g.user_id,
             count(*) filter (where g.correct_at is not null) as correct,
             round((
               avg(extract(epoch from (g.correct_at - r.starts_at)))
                 filter (where g.correct_at is not null)
             )::numeric, 1) as avg_seconds
      from public.duel_guesses g
      join public.duel_rounds r
        on r.match_id = g.match_id
       and r.round_no = g.round_no
      where g.match_id = p_match
      group by g.user_id
    ) s;
  end if;
  return jsonb_build_object(
    'match_id', v.id,
    'status', v.status,
    'config', v.config,
    'my_team', v_team,
    'players', v_players,
    'team_hp', to_jsonb(v.team_hp),
    'current_round', case
      when v.status = 'active' then public._duel_round_json(p_match, v.current_round, p_uid, false)
      else null
    end,
    'last_result', v_last_json,
    'winner_team', v.winner_team,
    'player_stats', v_stats,
    'server_now', now(),
    'online_seconds', ((public._duel_constants())->>'online_seconds')::integer
  );
end;
$function$;

create or replace function public.submit_duel_song_guess(p_match uuid, p_round integer, p_guess_id bigint default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := public._duel_require_user();
  v_match public.duel_matches%rowtype;
  v_round public.duel_rounds%rowtype;
  v_guess public.duel_guesses%rowtype;
  v_c jsonb := public._duel_constants();
  v_round_seconds numeric := (v_c->>'round_seconds')::numeric;
  v_count integer;
  v_stage integer;
  v_list text[];
  v_track public.music_tracks%rowtype;
  v_entry jsonb;
  v_correct boolean := false;
  v_score integer := 0;
  v_done boolean := false;
  v_deadline timestamptz;
  v_seconds numeric;
  v_time_frac numeric;
  v_stage_frac numeric;
  v_resolved jsonb;
  v_token text;
begin
  select * into v_match from public.duel_matches where id = p_match for update;
  if not found then
    raise exception 'not_member';
  end if;
  v_round_seconds := coalesce(nullif(v_match.config->>'round_seconds', '')::numeric, v_round_seconds);
  if v_match.status <> 'active' then
    raise exception 'match_over';
  end if;
  if v_match.game_mode <> 'song' or p_round <> v_match.current_round then
    if v_match.game_mode <> 'song' then
      raise exception 'invalid_config';
    end if;
    raise exception 'round_not_active';
  end if;
  if not exists (
    select 1 from public.duel_match_players
    where match_id = p_match and user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;

  select * into v_round
  from public.duel_rounds
  where match_id = p_match and round_no = p_round
  for update;
  if v_round.resolved_at is not null
     or now() < v_round.starts_at
     or now() >= v_round.deadline then
    raise exception 'round_not_active';
  end if;

  select * into v_guess
  from public.duel_guesses
  where match_id = p_match and round_no = p_round and user_id = v_uid
  for update;
  if v_guess.done then
    raise exception 'already_done';
  end if;

  v_count := coalesce(cardinality(v_guess.guesses), 0);
  if v_count >= 5 then
    raise exception 'no_guesses_left';
  end if;
  v_stage := v_count + 1;

  if p_guess_id is null then
    v_token := 'skip';
    v_entry := jsonb_build_object('type', 'skip', 'stage', v_stage);
  else
    if p_guess_id <= 0 then
      raise exception 'unknown_track';
    end if;
    if p_guess_id::text = any (coalesce(v_guess.guesses, '{}'::text[])) then
      raise exception 'already_guessed';
    end if;
    select * into v_track
    from public.music_tracks
    where id = p_guess_id and in_song;
    if not found then
      raise exception 'unknown_track';
    end if;
    v_token := p_guess_id::text;
    v_correct := p_guess_id = v_round.track_id;
    v_entry := jsonb_build_object(
      'type', case when v_correct then 'correct' else 'wrong' end,
      'stage', v_stage,
      'track_id', v_track.id,
      'title', v_track.title,
      'artist', v_track.artist_name
    );
  end if;

  v_list := coalesce(v_guess.guesses, '{}'::text[]) || v_token;

  if v_correct then
    if coalesce(v_round_seconds, 0) <= 0 then
      if v_round.deadline > now() + ((v_c->>'pressure_seconds') || ' seconds')::interval + interval '1 second' then
        v_time_frac := 1;
      else
        v_time_frac := least(
          1,
          greatest(
            0,
            extract(epoch from (v_round.deadline - now())) / (v_c->>'pressure_seconds')::numeric
          )
        );
      end if;
    else
      v_time_frac := least(
        1,
        greatest(
          0,
          extract(epoch from (v_round.base_deadline - now())) / v_round_seconds
        )
      );
    end if;
    v_stage_frac := (6 - v_stage)::numeric / 5;
    v_score := least(
      (v_c->>'max_score')::integer,
      greatest(
        (v_c->>'min_correct_score')::integer,
        round(
          (v_c->>'min_correct_score')::numeric
          + ((v_c->>'max_score')::numeric - (v_c->>'min_correct_score')::numeric)
            * (0.6 * v_time_frac + 0.4 * v_stage_frac)
        )::integer
      )
    );
    v_done := true;
  elsif v_count + 1 >= 5 then
    v_done := true;
  end if;

  update public.duel_guesses
  set
    guesses = v_list,
    feedback = coalesce(feedback, '[]'::jsonb) || jsonb_build_array(v_entry),
    correct_at = case when v_correct then now() else correct_at end,
    score = case when v_correct then v_score else score end,
    done = v_done
  where match_id = p_match and round_no = p_round and user_id = v_uid;

  v_deadline := v_round.deadline;
  if v_correct and not exists (
    select 1 from public.duel_guesses
    where match_id = p_match and round_no = p_round
      and user_id <> v_uid
      and correct_at is not null
  ) then
    update public.duel_rounds
    set deadline = least(
      deadline,
      now() + ((v_c->>'pressure_seconds') || ' seconds')::interval
    )
    where match_id = p_match and round_no = p_round
    returning deadline into v_deadline;
  end if;

  update public.duel_matches
  set last_activity_at = now()
  where id = p_match;

  if v_correct then
    v_seconds := round(extract(epoch from (now() - v_round.starts_at))::numeric, 1);
  end if;

  perform public._duel_broadcast(
    'duel:' || p_match::text,
    'player_guessed',
    jsonb_build_object(
      'user_id', v_uid,
      'round_no', p_round,
      'correct', v_correct,
      'done', v_done,
      'guess_count', coalesce(cardinality(v_list), 0),
      'seconds', v_seconds,
      'deadline', v_deadline
    )
  );

  if not exists (
    select 1
    from public.duel_guesses g
    join public.duel_match_players p on p.match_id = g.match_id and p.user_id = g.user_id
    where g.match_id = p_match and g.round_no = p_round and not g.done and p.left_at is null
  ) then
    v_resolved := public._duel_resolve(p_match, p_round);
  end if;

  return jsonb_build_object(
    'correct', v_correct,
    'done', v_done,
    'guesses_left', greatest(0, 5 - coalesce(cardinality(v_list), 0)),
    'score', v_score,
    'deadline', v_deadline,
    'feedback', v_entry,
    'resolved_state', v_resolved
  );
end;
$function$;

revoke all on function public._duel_pick_song(jsonb, bigint[]) from public;
revoke all on function public._duel_song_clip(bigint) from public;
revoke all on function public._duel_song_reveal(bigint) from public;
revoke all on function public.submit_duel_song_guess(uuid, integer, bigint) from public;
grant execute on function public.submit_duel_song_guess(uuid, integer, bigint) to authenticated;

commit;
