-- 013_rename_song_mode_to_encore.sql
-- Rename the Song game mode to Encore on an existing database.
-- Keeps the shared music_tracks / music_catalog_meta catalogue and the
-- separate Unshuffled mode (unshuffled_*.song_id, get_random_unshuffled_song).
-- Apply to idol-guessr-test after 010-012. Safe to run once.

begin;

-- Drop mode checks so existing 'song' rows can be rewritten.
alter table public.active_games
    drop constraint if exists active_games_mode_check;
alter table public.player_streaks
    drop constraint if exists player_streaks_mode_check;
alter table public.duel_matches
    drop constraint if exists duel_matches_game_mode_check;

update public.active_games
set mode = 'encore'
where mode = 'song';

update public.player_streaks
set mode = 'encore'
where mode = 'song';

update public.duel_matches
set game_mode = 'encore'
where game_mode = 'song';

update public.profiles
set game_mode = 'encore'
where game_mode = 'song';

update public.unlimited_game_tracking
set mode = 'encore'
where mode = 'song';

-- Rewrite stored duel/party config: game_mode and song_groups.
update public.duel_matches
set config = (
    case
        when config ? 'song_groups' then
            (config - 'song_groups') || jsonb_build_object(
                'encore_groups', coalesce(config->'encore_groups', config->'song_groups', '[]'::jsonb)
            )
        else config
    end
)
where config ? 'song_groups';

update public.duel_matches
set config = jsonb_set(config, '{game_mode}', '"encore"'::jsonb, true)
where config->>'game_mode' = 'song';

update public.duel_lobbies
set config = (
    case
        when config ? 'song_groups' then
            (config - 'song_groups') || jsonb_build_object(
                'encore_groups', coalesce(config->'encore_groups', config->'song_groups', '[]'::jsonb)
            )
        else config
    end
)
where config ? 'song_groups';

update public.duel_lobbies
set config = jsonb_set(config, '{game_mode}', '"encore"'::jsonb, true)
where config->>'game_mode' = 'song';

alter table public.active_games
    add constraint active_games_mode_check
        check (mode = any (array['infinite'::text, 'hangul'::text, 'classic'::text, 'encore'::text]));

alter table public.player_streaks
    add constraint player_streaks_mode_check
        check (mode = any (array['daily'::text, 'infinite'::text, 'hangul'::text, 'classic'::text, 'encore'::text]));

alter table public.duel_matches
    add constraint duel_matches_game_mode_check
        check (game_mode = any (array['visual'::text, 'classic'::text, 'unshuffled'::text, 'encore'::text]));

-- Rename mode tables, then their indexes, constraints, sequences, and policy.
alter table public.song_dailies rename to encore_dailies;
alter table public.song_secrets rename to encore_secrets;
alter table public.song_results rename to encore_results;

-- Primary-key and unique constraint names follow their indexes.
alter index if exists public.song_dailies_pkey rename to encore_dailies_pkey;
alter index if exists public.song_dailies_play_date_key rename to encore_dailies_play_date_key;
alter index if exists public.song_secrets_pkey rename to encore_secrets_pkey;
alter index if exists public.song_results_pkey rename to encore_results_pkey;
alter index if exists public.song_results_daily_once rename to encore_results_daily_once;
alter index if exists public.song_results_user_idx rename to encore_results_user_idx;

alter table public.encore_dailies rename constraint song_dailies_track_id_fkey to encore_dailies_track_id_fkey;

alter table public.encore_secrets rename constraint song_secrets_difficulty_check to encore_secrets_difficulty_check;
alter table public.encore_secrets rename constraint song_secrets_track_id_fkey to encore_secrets_track_id_fkey;
alter table public.encore_secrets rename constraint song_secrets_next_track_id_fkey to encore_secrets_next_track_id_fkey;
alter table public.encore_secrets rename constraint song_secrets_user_id_fkey to encore_secrets_user_id_fkey;

alter table public.encore_results rename constraint song_results_mode_check to encore_results_mode_check;
alter table public.encore_results rename constraint song_results_solved_stage_check to encore_results_solved_stage_check;
alter table public.encore_results rename constraint song_results_daily_id_fkey to encore_results_daily_id_fkey;
alter table public.encore_results rename constraint song_results_track_id_fkey to encore_results_track_id_fkey;
alter table public.encore_results rename constraint song_results_user_id_fkey to encore_results_user_id_fkey;

alter sequence if exists public.song_dailies_id_seq rename to encore_dailies_id_seq;
alter sequence if exists public.song_results_id_seq rename to encore_results_id_seq;

alter policy "players read own song results" on public.encore_results
    rename to "players read own encore results";

alter table public.music_tracks rename column in_song to in_encore;
alter index if exists public.music_tracks_song_idx rename to music_tracks_encore_idx;

CREATE OR REPLACE FUNCTION public.ensure_encore_daily(p_play_date date)
 RETURNS encore_dailies
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_daily public.encore_dailies%rowtype;
    v_track_id bigint;
begin
    select * into v_daily
    from public.encore_dailies
    where play_date = p_play_date;

    if found then
        return v_daily;
    end if;

    select t.id into v_track_id
    from public.music_tracks t
    where t.in_encore
      and t.playable
      and t.preview_url is not null
      and not exists (
          select 1
          from public.encore_dailies d
          where d.track_id = t.id
            and d.play_date >= p_play_date - 90
      )
    order by random()
    limit 1;

    if v_track_id is null then
        select t.id into v_track_id
        from public.music_tracks t
        where t.in_encore
          and t.playable
          and t.preview_url is not null
        order by random()
        limit 1;
    end if;

    if v_track_id is null then
        raise exception 'no_playable_encore_tracks';
    end if;

    insert into public.encore_dailies (track_id, play_date)
    values (v_track_id, p_play_date)
    on conflict (play_date) do nothing;

    select * into v_daily
    from public.encore_dailies
    where play_date = p_play_date;

    return v_daily;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_encore_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    with visual_meta as (
        select
            lower(btrim(u.group_name)) as key,
            min(u.gen)::int as gen,
            min(u.group_category) as group_category
        from public.unlimited_images u
        where nullif(btrim(u.group_name), '') is not null
        group by 1
    )
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', t.id,
                'title', t.title,
                'artist_name', t.artist_name,
                'group_name', t.group_name,
                'search_terms', t.search_terms,
                'gen', vm.gen,
                'group_category', vm.group_category
            )
            order by lower(t.title), lower(t.artist_name)
        ),
        '[]'::jsonb
    )
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where t.in_encore
      and t.playable
      and t.preview_url is not null;
$function$;

CREATE OR REPLACE FUNCTION public.get_encore_daily()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_today date := public.amsterdam_today();
    v_daily public.encore_dailies%rowtype;
    v_track public.music_tracks%rowtype;
    v_number integer;
    v_game public.active_games%rowtype;
    v_state jsonb;
    v_status text;
    v_answer jsonb := null;
    v_version bigint;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    v_daily := public.ensure_encore_daily(v_today);

    select * into v_track
    from public.music_tracks
    where id = v_daily.track_id;

    select count(*)::int into v_number
    from public.encore_dailies
    where play_date <= v_today;

    insert into public.encore_secrets (user_id, difficulty, track_id, next_track_id)
    values (v_uid, 'daily', v_daily.track_id, null)
    on conflict (user_id, difficulty) do update
        set track_id = excluded.track_id;

    select * into v_game
    from public.active_games
    where user_id = v_uid
      and mode = 'encore'
      and difficulty = 'daily'
      and image_mode = '';

    if found and (v_game.state->>'daily_id')::bigint = v_daily.id then
        v_state := v_game.state;
    else
        v_state := jsonb_build_object(
            'daily_id', v_daily.id,
            'play_date', v_today,
            'status', 'playing',
            'stage', 1,
            'guesses', '[]'::jsonb
        );
        insert into public.active_games (user_id, mode, difficulty, image_mode, state, updated_at)
        values (v_uid, 'encore', 'daily', '', v_state, now())
        on conflict (user_id, mode, difficulty, image_mode) do update
            set state = excluded.state,
                updated_at = now();
    end if;

    v_status := coalesce(v_state->>'status', 'playing');
    if v_status in ('won', 'lost') then
        v_answer := jsonb_build_object(
            'title', v_track.title,
            'artist', v_track.artist_name,
            'artwork_url', v_track.artwork_url,
            'track_view_url', v_track.track_view_url,
            'giphy_id', v_track.giphy_id
        );
    end if;

    select version into v_version from public.music_catalog_meta where id = true;

    return jsonb_build_object(
        'daily_id', v_daily.id,
        'number', v_number,
        'preview_url', v_track.preview_url,
        'clip_start_ms', v_track.clip_start_ms,
        'end_at', ((v_daily.play_date + 1)::timestamp at time zone 'Europe/Amsterdam'),
        'server_now', now(),
        'state', v_state,
        'answer', v_answer,
        'catalog_version', v_version
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_encore_groups()
 RETURNS TABLE(name text, song_count integer, gen integer, group_category text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    with visual_meta as (
        select
            lower(btrim(u.group_name)) as key,
            min(u.gen)::int as gen,
            min(u.group_category) as group_category
        from public.unlimited_images u
        where nullif(btrim(u.group_name), '') is not null
        group by 1
    )
    select
        coalesce(t.group_name, t.artist_name) as name,
        count(*)::int as song_count,
        vm.gen,
        vm.group_category
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where t.in_encore
      and t.playable
      and t.preview_url is not null
    group by coalesce(t.group_name, t.artist_name), vm.gen, vm.group_category
    order by lower(coalesce(t.group_name, t.artist_name));
$function$;

CREATE OR REPLACE FUNCTION public.report_encore_preview_failure(p_difficulty text, p_groups text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_secret public.encore_secrets%rowtype;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;
    if p_difficulty is null or p_difficulty not in ('daily', 'infinite') then
        raise exception 'invalid_difficulty';
    end if;

    select * into v_secret
    from public.encore_secrets
    where user_id = v_uid and difficulty = p_difficulty;

    if found then
        update public.music_tracks
        set preview_failures = preview_failures + 1,
            playable = case when preview_failures + 1 >= 2 then false else playable end
        where id = v_secret.track_id;
    end if;

    if p_difficulty = 'infinite' then
        update public.encore_secrets
        set next_track_id = null
        where user_id = v_uid and difficulty = 'infinite';
        return public.start_encore_round(p_groups, case when found then array[v_secret.track_id] else '{}'::bigint[] end);
    end if;

    return jsonb_build_object('retry', true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.start_encore_round(p_groups text[] DEFAULT NULL::text[], p_exclude bigint[] DEFAULT '{}'::bigint[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_secret public.encore_secrets%rowtype;
    v_curr public.music_tracks%rowtype;
    v_next public.music_tracks%rowtype;
    v_exclude bigint[] := coalesce(p_exclude, '{}'::bigint[]);
    v_version bigint;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    select * into v_secret
    from public.encore_secrets
    where user_id = v_uid and difficulty = 'infinite';

    if found and v_secret.next_track_id is not null then
        select * into v_curr
        from public.music_tracks t
        where t.id = v_secret.next_track_id
          and t.in_encore
          and t.playable
          and t.preview_url is not null
          and (
              p_groups is null
              or cardinality(p_groups) = 0
              or coalesce(t.group_name, t.artist_name) = any (p_groups)
          )
          and not (t.id = any (v_exclude));
    end if;

    if v_curr.id is null then
        select * into v_curr
        from public.music_tracks t
        where t.in_encore
          and t.playable
          and t.preview_url is not null
          and (
              p_groups is null
              or cardinality(p_groups) = 0
              or coalesce(t.group_name, t.artist_name) = any (p_groups)
          )
        order by (t.id = any (v_exclude)), random()
        limit 1;
    end if;

    if v_curr.id is null then
        raise exception 'no_matching_tracks';
    end if;

    select * into v_next
    from public.music_tracks t
    where t.in_encore
      and t.playable
      and t.preview_url is not null
      and t.id <> v_curr.id
      and (
          p_groups is null
          or cardinality(p_groups) = 0
          or coalesce(t.group_name, t.artist_name) = any (p_groups)
      )
    order by (t.id = any (v_exclude)), random()
    limit 1;

    insert into public.encore_secrets (user_id, difficulty, track_id, next_track_id)
    values (v_uid, 'infinite', v_curr.id, v_next.id)
    on conflict (user_id, difficulty) do update
        set track_id = excluded.track_id,
            next_track_id = excluded.next_track_id;

    insert into public.active_games (user_id, mode, difficulty, image_mode, state, updated_at)
    values (
        v_uid,
        'encore',
        'infinite',
        '',
        jsonb_build_object(
            'status', 'playing',
            'stage', 1,
            'guesses', '[]'::jsonb
        ),
        now()
    )
    on conflict (user_id, mode, difficulty, image_mode) do update
        set state = excluded.state,
            updated_at = now();

    select version into v_version from public.music_catalog_meta where id = true;

    return jsonb_build_object(
        'preview_url', v_curr.preview_url,
        'clip_start_ms', v_curr.clip_start_ms,
        'next', case
            when v_next.id is not null then jsonb_build_object(
                'preview_url', v_next.preview_url,
                'clip_start_ms', v_next.clip_start_ms
            )
            else null
        end,
        'catalog_version', v_version
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_encore_guess(p_difficulty text, p_guess_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_secret public.encore_secrets%rowtype;
    v_answer_track public.music_tracks%rowtype;
    v_guess_track public.music_tracks%rowtype;
    v_game public.active_games%rowtype;
    v_state jsonb;
    v_status text;
    v_stage integer;
    v_guesses jsonb;
    v_entry jsonb;
    v_daily_id bigint;
    v_play_date date;
    v_streak jsonb := null;
    v_answer jsonb := null;
    v_already_guessed boolean := false;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;
    if p_difficulty is null or p_difficulty not in ('daily', 'infinite') then
        raise exception 'invalid_difficulty';
    end if;

    select * into v_game
    from public.active_games
    where user_id = v_uid
      and mode = 'encore'
      and difficulty = p_difficulty
      and image_mode = ''
    for update;

    if not found then
        raise exception 'no_active_round';
    end if;

    select * into v_secret
    from public.encore_secrets
    where user_id = v_uid and difficulty = p_difficulty;

    if not found then
        raise exception 'no_active_secret';
    end if;

    select * into v_answer_track
    from public.music_tracks
    where id = v_secret.track_id;

    v_state := v_game.state;
    v_status := coalesce(v_state->>'status', 'playing');
    v_stage := coalesce((v_state->>'stage')::int, 1);
    v_guesses := coalesce(v_state->'guesses', '[]'::jsonb);

    if v_status in ('won', 'lost') then
        return jsonb_build_object(
            'status', v_status,
            'stage', v_stage,
            'guesses', v_guesses,
            'answer', jsonb_build_object(
                'title', v_answer_track.title,
                'artist', v_answer_track.artist_name,
                'artwork_url', v_answer_track.artwork_url,
                'track_view_url', v_answer_track.track_view_url,
                'giphy_id', v_answer_track.giphy_id
            )
        );
    end if;

    if p_guess_id is null then
        v_entry := jsonb_build_object('type', 'skip', 'stage', v_stage);
    else
        select exists (
            select 1
            from jsonb_array_elements(v_guesses) elem
            where (elem->>'track_id')::bigint = p_guess_id
        ) into v_already_guessed;

        if v_already_guessed then
            raise exception 'duplicate_guess';
        end if;

        select * into v_guess_track
        from public.music_tracks
        where id = p_guess_id and in_encore;

        if not found then
            raise exception 'unknown_track';
        end if;

        if p_guess_id = v_secret.track_id then
            v_status := 'won';
            v_entry := jsonb_build_object(
                'type', 'correct',
                'stage', v_stage,
                'track_id', v_guess_track.id,
                'title', v_guess_track.title,
                'artist', v_guess_track.artist_name
            );
        else
            v_entry := jsonb_build_object(
                'type', 'wrong',
                'stage', v_stage,
                'track_id', v_guess_track.id,
                'title', v_guess_track.title,
                'artist', v_guess_track.artist_name
            );
        end if;
    end if;

    v_guesses := v_guesses || jsonb_build_array(v_entry);

    if v_status <> 'won' then
        if v_stage >= 5 then
            v_status := 'lost';
        else
            v_stage := v_stage + 1;
        end if;
    end if;

    v_state := v_state || jsonb_build_object(
        'status', v_status,
        'stage', v_stage,
        'guesses', v_guesses
    );

    update public.active_games
    set state = v_state,
        updated_at = now()
    where user_id = v_uid
      and mode = 'encore'
      and difficulty = p_difficulty
      and image_mode = '';

    if v_status in ('won', 'lost') then
        v_daily_id := case when p_difficulty = 'daily' then (v_state->>'daily_id')::bigint else null end;
        v_play_date := case
            when p_difficulty = 'daily' and v_state ? 'play_date'
            then (v_state->>'play_date')::date
            else public.amsterdam_today()
        end;

        insert into public.encore_results (user_id, track_id, mode, daily_id, solved_stage)
        values (
            v_uid,
            v_secret.track_id,
            p_difficulty,
            v_daily_id,
            case when v_status = 'won' then v_stage::smallint else null end
        )
        on conflict (user_id, daily_id) where daily_id is not null do nothing;

        v_streak := public.apply_player_streak(
            v_uid,
            'encore',
            p_difficulty,
            '',
            v_status = 'won',
            case when v_status = 'won' then v_stage else null end,
            v_play_date
        );

        v_answer := jsonb_build_object(
            'title', v_answer_track.title,
            'artist', v_answer_track.artist_name,
            'artwork_url', v_answer_track.artwork_url,
            'track_view_url', v_answer_track.track_view_url,
            'giphy_id', v_answer_track.giphy_id
        );
    end if;

    return jsonb_build_object(
        'status', v_status,
        'stage', v_stage,
        'guesses', v_guesses,
        'streak', v_streak,
        'answer', v_answer
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public._duel_pick_encore(p_config jsonb, p_exclude bigint[])
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id bigint;
  v_groups text[];
  v_gens integer[];
  v_group text := coalesce(p_config->>'group', 'both');
  v_all_gens boolean;
begin
  select coalesce(array_agg(value), '{}')
    into v_groups
  from jsonb_array_elements_text(coalesce(p_config->'encore_groups', '[]'::jsonb)) as picked(value);

  select coalesce(array_agg(value::integer), '{}')
    into v_gens
  from jsonb_array_elements_text(coalesce(p_config->'gens', '[]'::jsonb));

  v_all_gens :=
    coalesce(cardinality(v_gens), 0) = 0
    or v_gens @> array[2, 3, 4, 5];

  with visual_meta as (
    select
      lower(btrim(u.group_name)) as key,
      min(u.gen)::int as gen,
      min(u.group_category) as group_category
    from public.unlimited_images u
    where nullif(btrim(u.group_name), '') is not null
    group by 1
  )
  select t.id into v_id
  from public.music_tracks t
  left join visual_meta vm
    on vm.key = lower(
      case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
        when 'zerobaseone' then 'zb1'
        else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
      end
    )
  where t.in_encore
    and t.playable
    and t.preview_url is not null
    and (
      coalesce(cardinality(v_groups), 0) = 0
      or coalesce(t.group_name, t.artist_name) = any (v_groups)
    )
    and (
      (
        v_group in ('both', '')
        and v_all_gens
      )
      or (
        vm.key is not null
        and (v_group in ('both', '') or vm.group_category = v_group)
        and (v_all_gens or vm.gen = any (v_gens))
      )
    )
    and (
      p_exclude is null
      or coalesce(cardinality(p_exclude), 0) = 0
      or not (t.id = any (p_exclude))
    )
  order by random()
  limit 1;

  if v_id is null then
    with visual_meta as (
      select
        lower(btrim(u.group_name)) as key,
        min(u.gen)::int as gen,
        min(u.group_category) as group_category
      from public.unlimited_images u
      where nullif(btrim(u.group_name), '') is not null
      group by 1
    )
    select t.id into v_id
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where t.in_encore
      and t.playable
      and t.preview_url is not null
      and (
        coalesce(cardinality(v_groups), 0) = 0
        or coalesce(t.group_name, t.artist_name) = any (v_groups)
      )
      and (
        (
          v_group in ('both', '')
          and v_all_gens
        )
        or (
          vm.key is not null
          and (v_group in ('both', '') or vm.group_category = v_group)
          and (v_all_gens or vm.gen = any (v_gens))
        )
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

CREATE OR REPLACE FUNCTION public._duel_encore_clip(p_track_id bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

CREATE OR REPLACE FUNCTION public._duel_encore_reveal(p_track_id bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

CREATE OR REPLACE FUNCTION public.submit_duel_encore_guess(p_match uuid, p_round integer, p_guess_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if v_match.game_mode <> 'encore' or p_round <> v_match.current_round then
    if v_match.game_mode <> 'encore' then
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
    where id = p_guess_id and in_encore;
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

CREATE OR REPLACE FUNCTION public.apply_player_streak(p_user uuid, p_mode text, p_difficulty text, p_image_mode text, p_won boolean, p_guess_count integer, p_play_date date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_row public.player_streaks%rowtype;
    v_today date := coalesce(p_play_date, public.amsterdam_today());
    v_dist jsonb;
    v_key text;
    v_calendar boolean := p_mode = 'daily'
        or (p_mode in ('classic', 'encore') and coalesce(p_difficulty, '') = 'daily');
begin
    insert into public.player_streaks (user_id, mode, difficulty, image_mode, leaderboard_eligible)
    values (p_user, p_mode, coalesce(p_difficulty, ''), coalesce(p_image_mode, ''), true)
    on conflict (user_id, mode, difficulty, image_mode) do update set leaderboard_eligible = true
    returning * into v_row;

    select * into v_row from public.player_streaks
    where user_id = p_user
      and mode = p_mode
      and difficulty = coalesce(p_difficulty, '')
      and image_mode = coalesce(p_image_mode, '');

    if v_calendar and v_row.last_played_on >= v_today then
        return jsonb_build_object(
            'current_streak', v_row.current_streak,
            'max_streak', v_row.max_streak,
            'total_games', v_row.total_games,
            'total_wins', v_row.total_wins,
            'win_guesses', v_row.win_guesses,
            'guess_distribution', v_row.guess_distribution,
            'last_played_on', v_row.last_played_on
        );
    end if;

    v_dist := v_row.guess_distribution;
    if p_won then
        if v_calendar and v_row.last_played_on = (v_today - 1) then
            v_row.current_streak := v_row.current_streak + 1;
        elsif v_calendar then
            v_row.current_streak := 1;
        else
            v_row.current_streak := v_row.current_streak + 1;
        end if;
        v_row.total_wins := v_row.total_wins + 1;
        if p_mode in ('classic', 'encore') and coalesce(p_guess_count, 0) > 0 then
            v_row.win_guesses := v_row.win_guesses + p_guess_count;
        end if;
        if (p_mode = 'daily' and p_guess_count between 1 and 6)
           or (p_mode = 'encore' and coalesce(p_difficulty, '') = 'daily' and p_guess_count between 1 and 5) then
            v_key := p_guess_count::text;
            v_dist := v_dist || jsonb_build_object(v_key, coalesce((v_dist->>v_key)::int, 0) + 1);
        end if;
    else
        v_row.current_streak := 0;
    end if;

    v_row.total_games := v_row.total_games + 1;
    v_row.max_streak := greatest(v_row.max_streak, v_row.current_streak);
    if v_calendar then v_row.last_played_on := v_today; end if;

    update public.player_streaks
    set
        current_streak = v_row.current_streak,
        max_streak = v_row.max_streak,
        total_games = v_row.total_games,
        total_wins = v_row.total_wins,
        win_guesses = v_row.win_guesses,
        guess_distribution = v_dist,
        last_played_on = v_row.last_played_on,
        leaderboard_eligible = true,
        updated_at = now()
    where user_id = p_user
      and mode = p_mode
      and difficulty = coalesce(p_difficulty, '')
      and image_mode = coalesce(p_image_mode, '');

    return jsonb_build_object(
        'current_streak', v_row.current_streak,
        'max_streak', v_row.max_streak,
        'total_games', v_row.total_games,
        'total_wins', v_row.total_wins,
        'win_guesses', v_row.win_guesses,
        'guess_distribution', v_dist,
        'last_played_on', case when v_calendar then v_today else v_row.last_played_on end
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public.apply_streak_decay(p_current_streak integer, p_last_played_on date, p_mode text, p_difficulty text)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    select case
        when p_mode = 'daily'
          or (p_mode in ('classic', 'encore') and coalesce(p_difficulty, '') = 'daily')
        then case
            when p_last_played_on < public.amsterdam_today() - 1
            then 0
            else p_current_streak
        end
        else p_current_streak
    end;
$function$;

CREATE OR REPLACE FUNCTION public._duel_create_round(p_match uuid, p_round integer, p_starts_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_match public.duel_matches%rowtype;
  v_idol integer;
  v_track bigint;
  v_deadline timestamptz;
  v_mult numeric(4,2);
  v_seconds numeric;
begin
  select * into v_match from public.duel_matches where id = p_match;
  if v_match.game_mode not in ('visual', 'classic', 'encore') then
    raise exception 'invalid_config';
  end if;
  v_seconds := coalesce(nullif(v_match.config->>'round_seconds', '')::numeric, 0);
  if v_seconds <= 0 then
    v_deadline := p_starts_at + interval '12 hours';
  else
    v_deadline := p_starts_at + (v_seconds || ' seconds')::interval;
  end if;
  v_mult := case when p_round <= 3 then 1.00 else (1.0 + 0.5 * (p_round - 3))::numeric(4,2) end;

  if v_match.game_mode = 'encore' then
    v_track := public._duel_pick_encore(v_match.config, v_match.used_track_ids);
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

CREATE OR REPLACE FUNCTION public._duel_normalize_config(p_config jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v jsonb := coalesce(p_config, '{}'::jsonb);
  v_mode text := coalesce(v->>'game_mode', 'visual');
  v_image text := coalesce(v->>'image_mode', 'pixelated');
  v_group text := coalesce(v->>'group', 'both');
  v_bad boolean;
  v_gens integer[];
  v_encore_groups text[];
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
      'encore_groups', '[]'::jsonb,
      'max_players', 2,
      'round_seconds', (v_c->>'round_seconds')::integer,
      'max_guesses', (v_c->>'max_guesses')::integer
    );
  end if;

  if v_mode not in ('visual', 'classic', 'unshuffled', 'encore')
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

  if not v ? 'encore_groups' or v->'encore_groups' is null then
    v_encore_groups := '{}';
  elsif jsonb_typeof(v->'encore_groups') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'encore_groups') as groups(elem)
      where jsonb_typeof(elem) <> 'string'
         or length(btrim(elem #>> '{}')) = 0
         or length(elem #>> '{}') > 120
    ) into v_bad;
    if coalesce(v_bad, false) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct btrim(elem #>> '{}') order by btrim(elem #>> '{}')), '{}')
      into v_encore_groups
    from jsonb_array_elements(v->'encore_groups') as groups(elem);
    if coalesce(cardinality(v_encore_groups), 0) > 400 then
      raise exception 'invalid_config';
    end if;
  end if;

  begin
    v_max_players := coalesce((v->>'max_players')::integer, 20);
    v_round_seconds := coalesce((v->>'round_seconds')::integer, 0);
    if v_mode = 'classic' then
      v_max_guesses := coalesce((v->>'max_guesses')::integer, 8);
    elsif v_mode = 'encore' then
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
  elsif v_mode = 'encore' then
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
    'encore_groups', to_jsonb(v_encore_groups),
    'max_players', v_max_players,
    'round_seconds', v_round_seconds,
    'max_guesses', v_max_guesses
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public._duel_resolve(p_match uuid, p_round integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_encore jsonb;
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
  if v_match.game_mode = 'encore' then
    v_encore := public._duel_encore_reveal(v_round.track_id);
    v_answer := concat_ws(' - ', v_encore->>'title', v_encore->>'artist');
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
        'idol', case when v_match.game_mode = 'encore' then null else public._duel_public_idol(v_round.idol_id) end,
        'encore', case when v_match.game_mode = 'encore' then v_encore else null end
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

CREATE OR REPLACE FUNCTION public._duel_round_json(p_match uuid, p_round integer, p_uid uuid, p_blank_mine boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      when v_mode in ('classic', 'encore') then null
      else public._duel_public_idol(v_round.idol_id)
    end,
    'encore', case
      when v_mode = 'encore' then public._duel_encore_clip(v_round.track_id)
      else null
    end,
    'my_guesses', to_jsonb(coalesce(v_guesses, '{}'::text[])),
    'my_done', coalesce(v_done, false),
    'max_guesses', case
      when v_mode = 'classic' then to_jsonb(null::integer)
      when v_mode = 'encore' then to_jsonb(5)
      else to_jsonb(v_max)
    end,
    'players_done', v_done_ids,
    'correct_players', v_correct_ids
  );

  if v_mode in ('classic', 'encore') then
    v_json := v_json || jsonb_build_object('my_feedback', coalesce(v_feedback, '[]'::jsonb));
  end if;

  return v_json;
end;
$function$;

CREATE OR REPLACE FUNCTION public._duel_state(p_match uuid, p_uid uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v public.duel_matches%rowtype;
  v_players jsonb;
  v_team smallint;
  v_last public.duel_rounds%rowtype;
  v_answer text;
  v_player_scores jsonb;
  v_last_json jsonb := null;
  v_stats jsonb := null;
  v_encore jsonb;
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
    if v.game_mode = 'encore' then
      v_encore := public._duel_encore_reveal(v_last.track_id);
      v_answer := concat_ws(' - ', v_encore->>'title', v_encore->>'artist');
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
      'idol', case when v.game_mode = 'encore' then null else public._duel_public_idol(v_last.idol_id) end,
      'encore', case when v.game_mode = 'encore' then v_encore else null end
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

-- Match the live execute grants from the Song functions.
revoke all on function public.ensure_encore_daily(date) from public, anon, authenticated;
grant execute on function public.ensure_encore_daily(date) to service_role;

revoke all on function public.get_encore_catalog() from public;
grant execute on function public.get_encore_catalog() to anon, authenticated, service_role;

revoke all on function public.get_encore_groups() from public;
grant execute on function public.get_encore_groups() to anon, authenticated, service_role;

revoke all on function public.start_encore_round(text[], bigint[]) from public;
grant execute on function public.start_encore_round(text[], bigint[]) to anon, authenticated, service_role;

revoke all on function public.get_encore_daily() from public;
grant execute on function public.get_encore_daily() to anon, authenticated, service_role;

revoke all on function public.submit_encore_guess(text, bigint) from public;
grant execute on function public.submit_encore_guess(text, bigint) to anon, authenticated, service_role;

revoke all on function public.report_encore_preview_failure(text, text[]) from public;
grant execute on function public.report_encore_preview_failure(text, text[]) to anon, authenticated, service_role;

revoke all on function public._duel_pick_encore(jsonb, bigint[]) from public;
grant execute on function public._duel_pick_encore(jsonb, bigint[]) to anon, authenticated, service_role;

revoke all on function public._duel_encore_clip(bigint) from public;
grant execute on function public._duel_encore_clip(bigint) to anon, authenticated, service_role;

revoke all on function public._duel_encore_reveal(bigint) from public;
grant execute on function public._duel_encore_reveal(bigint) to anon, authenticated, service_role;

revoke all on function public.submit_duel_encore_guess(uuid, integer, bigint) from public;
grant execute on function public.submit_duel_encore_guess(uuid, integer, bigint) to anon, authenticated, service_role;

revoke all on function public.apply_player_streak(uuid, text, text, text, boolean, integer, date) from public, anon, authenticated;
grant execute on function public.apply_player_streak(uuid, text, text, text, boolean, integer, date) to service_role;

-- Drop the old Song-mode functions after callers have been rewritten.
drop function if exists public.report_song_preview_failure(text, text[]);
drop function if exists public.submit_song_guess(text, bigint);
drop function if exists public.get_song_daily();
drop function if exists public.start_song_round(text[], bigint[]);
drop function if exists public.get_song_groups();
drop function if exists public.get_song_catalog();
drop function if exists public.ensure_song_daily(date);
drop function if exists public.submit_duel_song_guess(uuid, integer, bigint);
drop function if exists public._duel_pick_song(jsonb, bigint[]);
drop function if exists public._duel_song_clip(bigint);
drop function if exists public._duel_song_reveal(bigint);

commit;
