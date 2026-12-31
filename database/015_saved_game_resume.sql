-- 015_saved_game_resume.sql
-- Persist each solo game's filters on active_games.state, return them from
-- get_my_overview, and add Encore resume so a refresh or another device can
-- restore the current song, stage, and guesses.
--
-- Backward compatible:
--   * New RPC arguments have defaults, so older clients keep working.
--   * Extra state fields are additive. Older clients ignore them.
--   * start_encore_round still starts a new song. Resume is a new RPC.
--
-- Apply to the target database after merge. Do not run this from the app.
-- Safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Visual / Hangul: keep saved hand-picked groups when a later fetch omits them
-- ---------------------------------------------------------------------------
create or replace function public.start_infinite_round(
    p_difficulty text,
    p_image_mode text,
    p_group text default null,
    p_gens integer[] default null,
    p_count integer default 5,
    p_exclude text[] default null,
    p_bind boolean default false,
    p_groups text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_rows jsonb;
  v_saved jsonb;
  v_uid uuid := auth.uid();
  v_difficulty text := coalesce(nullif(p_difficulty, ''), 'normal');
  v_image_mode text := coalesce(nullif(p_image_mode, ''), 'pixelated');
begin
  if p_groups is not null then
    perform set_config(
      'idolguessr.visual_groups',
      case
        when cardinality(p_groups) = 0 then '[]'
        else to_jsonb(p_groups)::text
      end,
      true
    );
  elsif v_uid is not null then
    select g.state->'visual_groups' into v_saved
    from public.active_games g
    where g.user_id = v_uid
      and g.mode = 'infinite'
      and g.difficulty = v_difficulty
      and g.image_mode = v_image_mode;
    if jsonb_typeof(v_saved) = 'array' then
      perform set_config('idolguessr.visual_groups', v_saved::text, true);
    end if;
  end if;

  v_rows := public.bind_or_issue_round(
    'unlimited', p_difficulty, p_image_mode, p_group, p_gens, p_count, p_exclude, p_bind
  );
  return v_rows;
end;
$function$;

-- Store group / gen / visual filters on the saved round.
create or replace function public.bind_or_issue_round(
    p_pool text,
    p_difficulty text,
    p_image_mode text,
    p_group text,
    p_gens integer[],
    p_count integer,
    p_exclude text[],
    p_bind boolean
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_mode text := case when p_pool = 'hangul' then 'hangul' else 'infinite' end;
  v_difficulty text := case when p_pool = 'hangul' then '' else coalesce(nullif(p_difficulty, ''), 'normal') end;
  v_image_mode text := case when p_pool = 'hangul' then '' else coalesce(nullif(p_image_mode, ''), 'pixelated') end;
  v_state jsonb;
  v_rows jsonb;
  v_ids jsonb;
  v_new_ids jsonb;
  v_limits record;
  v_current integer;
  v_index integer;
  v_len integer;
  v_outcome text;
  v_idol integer;
  v_locked boolean := false;
  v_used integer;
  v_queued integer;
  v_queued_row jsonb;
  v_group_filter text;
  v_visual_groups jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_pool not in ('unlimited', 'hangul') then raise exception 'invalid_pool'; end if;

  v_group_filter := case
    when p_group in ('boy-group', 'girl-group', 'both') then p_group
    else 'both'
  end;
  v_visual_groups := coalesce(nullif(current_setting('idolguessr.visual_groups', true), '')::jsonb, '[]'::jsonb);

  select state into v_state
  from public.active_games
  where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode
  for update;

  select * into v_limits from public.round_limits(p_pool, v_difficulty);

  if p_pool = 'unlimited' and v_state is not null then
    perform public._place_queued_visual_next(v_uid, v_difficulty, v_image_mode, p_group, p_gens, false);
    select state into v_state
    from public.active_games
    where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode
    for update;
  end if;

  if coalesce(p_bind, false) and v_state is not null then
    v_current := nullif(v_state->>'current_idol_id', '')::integer;
    v_outcome := coalesce(v_state->>'last_outcome', '');
    v_index := coalesce((v_state->>'issued_index')::integer, 0);
    v_len := coalesce(jsonb_array_length(v_state->'issued_ids'), 0);
    v_used := case
      when jsonb_typeof(v_state->'guesses') = 'array' then jsonb_array_length(v_state->'guesses')
      else 0
    end;
    if v_outcome <> 'lost' and v_len > 0 then
      if v_current is not null
         and v_outcome not in ('won', 'lost')
         and coalesce((v_state->>'skip_armed')::boolean, false) = false then
        if coalesce(v_limits.max_guesses, 0) > 0 and v_used >= v_limits.max_guesses then
          perform public.apply_player_streak(v_uid, v_mode, v_difficulty, v_image_mode, false, v_used);
        else
          return public.issued_idols(v_mode, v_state->'issued_ids', v_index);
        end if;
      end if;
      if v_current is null and v_outcome = 'won' and v_index + 1 < v_len then
        v_index := v_index + 1;
        v_locked := true;
      elsif v_current is null and v_outcome <> 'won' then
        v_index := least(greatest(v_index, 0), v_len - 1);
        v_locked := true;
      elsif coalesce((v_state->>'skip_armed')::boolean, false) and v_index + 1 < v_len then
        v_index := v_index + 1;
        v_locked := true;
      end if;
      if v_locked then
        v_idol := (v_state->'issued_ids'->>v_index)::integer;
        v_state := v_state || jsonb_build_object(
          'current_idol_id', v_idol,
          'issued_index', v_index,
          'guesses', '[]'::jsonb,
          'guess_statuses', '[]'::jsonb,
          'last_outcome', null,
          'skip_armed', false
        );
        update public.active_games
        set state = v_state, updated_at = now()
        where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode;
        return public.issued_idols(v_mode, v_state->'issued_ids', v_index);
      end if;
    end if;
  end if;

  v_rows := public.issue_pool_images(p_pool, greatest(p_count, 1), p_group, p_gens, p_exclude);

  if p_pool = 'unlimited' and coalesce(p_bind, false) then
    select n.idol_id into v_queued
    from public.next_idols n
    where n.user_id = v_uid and n.pool = 'unlimited'
    for update;

    if v_queued is not null then
      v_queued_row := public._queued_visual_idol_row(v_queued, p_group, p_gens);

      if v_queued_row is not null then
        v_rows := jsonb_build_array(v_queued_row) || coalesce((
          select jsonb_agg(elem order by ord)
          from jsonb_array_elements(coalesce(v_rows, '[]'::jsonb)) with ordinality as t(elem, ord)
          where (elem->>'id')::integer <> v_queued
        ), '[]'::jsonb);

        select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
        into v_rows
        from jsonb_array_elements(v_rows) with ordinality as t(elem, ord)
        where ord <= greatest(p_count, 1);

        delete from public.next_idols
        where user_id = v_uid and pool = 'unlimited';
      elsif not exists (
        select 1 from public.unlimited_images where id = v_queued
      ) then
        delete from public.next_idols
        where user_id = v_uid and pool = 'unlimited';
      end if;
    end if;
  end if;

  if coalesce(p_bind, false) then
    select coalesce(jsonb_agg((elem->>'id')::integer order by ord), '[]'::jsonb)
      into v_ids
    from jsonb_array_elements(v_rows) with ordinality as t(elem, ord);
    if coalesce(jsonb_array_length(v_ids), 0) = 0 then
      return '[]'::jsonb;
    end if;
    v_state := jsonb_build_object(
      'current_idol_id', (v_ids->>0)::integer,
      'issued_ids', v_ids,
      'issued_index', 0,
      'guesses', '[]'::jsonb,
      'guess_statuses', '[]'::jsonb,
      'hints_remaining', v_limits.max_hints,
      'skips_remaining', v_limits.max_skips,
      'last_outcome', null,
      'skip_armed', false,
      'visual_groups', case when p_pool = 'unlimited' then v_visual_groups else '[]'::jsonb end,
      'group_filter', v_group_filter,
      'gen_filter', case when p_gens is null then 'null'::jsonb else to_jsonb(p_gens) end
    );
    insert into public.active_games (user_id, mode, difficulty, image_mode, state)
    values (v_uid, v_mode, v_difficulty, v_image_mode, v_state)
    on conflict (user_id, mode, difficulty, image_mode) do update
      set state = excluded.state, updated_at = now();
    return v_rows;
  end if;

  if v_state is not null then
    if p_pool = 'unlimited' then
      v_state := v_state || jsonb_build_object('visual_groups', v_visual_groups);
    end if;
    if p_group is not null then
      v_state := v_state || jsonb_build_object('group_filter', v_group_filter);
    end if;
    if p_gens is not null then
      v_state := v_state || jsonb_build_object('gen_filter', to_jsonb(p_gens));
    end if;
    if coalesce(jsonb_array_length(v_rows), 0) > 0 then
      select coalesce(jsonb_agg((elem->>'id')::integer order by ord), '[]'::jsonb)
        into v_new_ids
      from jsonb_array_elements(v_rows) with ordinality as t(elem, ord)
      where not coalesce(v_state->'issued_ids', '[]'::jsonb) @> jsonb_build_array((elem->>'id')::integer);
      if coalesce(jsonb_array_length(v_new_ids), 0) > 0 then
        v_state := v_state || jsonb_build_object(
          'issued_ids', coalesce(v_state->'issued_ids', '[]'::jsonb) || v_new_ids
        );
      end if;
    end if;
    update public.active_games
    set state = v_state, updated_at = now()
    where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode;
  end if;
  return v_rows;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Classic: keep reuse-filters on the saved infinite game
-- ---------------------------------------------------------------------------
drop function if exists public.start_classic_round(text, integer[], integer);

create function public.start_classic_round(
    p_group text default null,
    p_gens integer[] default null,
    p_max_guesses integer default null,
    p_reuse boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
    v_uid uuid := auth.uid();
    v_state jsonb;
    v_filter text;
    v_gens integer[];
    v_max integer;
    v_seen jsonb;
    v_profile bigint;
    v_queued bigint;
    v_reuse boolean;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;

    select state into v_state
    from public.active_games
    where user_id = v_uid and mode = 'classic' and difficulty = 'infinite' and image_mode = ''
    for update;

    if v_state->>'status' = 'in_progress' then
        raise exception 'round_in_progress';
    end if;

    v_seen := coalesce(v_state->'seen_ids', '[]'::jsonb);
    v_reuse := case
        when p_reuse is not null then p_reuse
        else coalesce((v_state->>'reuse_filters')::boolean, false)
    end;
    v_filter := case
        when p_group in ('boy-group', 'girl-group', 'both') then p_group
        else coalesce(v_state->>'group_filter', 'both')
    end;
    if v_filter not in ('boy-group', 'girl-group', 'both') then
        v_filter := 'both';
    end if;

    select array_agg(distinct picked.g order by picked.g)
    into v_gens
    from unnest(coalesce(p_gens, array[]::integer[])) as picked(g)
    where picked.g in (2, 3, 4, 5);

    if v_gens is null or v_gens @> array[2, 3, 4, 5]::integer[] then
        v_gens := null;
    end if;

    v_max := case when p_max_guesses in (4, 6, 8, 10) then p_max_guesses else null end;

    select n.idol_id into v_queued
    from public.next_idols n
    where n.user_id = v_uid and n.pool = 'classic'
    for update;

    if v_queued is not null then
        select p.id into v_profile
        from public.idol_profiles p
        join public.unlimited_images u on u.id = p.image_id
        where p.id = v_queued
          and public.classic_matches_group(u.group_category, p.gender, v_filter)
          and (v_gens is null or u.gen = any(v_gens));

        if v_profile is not null then
            delete from public.next_idols
            where user_id = v_uid and pool = 'classic';
        elsif not exists (
            select 1 from public.idol_profiles where id = v_queued
        ) then
            delete from public.next_idols
            where user_id = v_uid and pool = 'classic';
        end if;
    end if;

    if v_profile is null then
        select p.id into v_profile
        from public.idol_profiles p
        join public.unlimited_images u on u.id = p.image_id
        where public.classic_matches_group(u.group_category, p.gender, v_filter)
          and (v_gens is null or u.gen = any(v_gens))
        order by (
            p.id in (
                select value::bigint
                from jsonb_array_elements_text(v_seen)
                where value ~ '^[0-9]+$'
            )
        ), random()
        limit 1;
    end if;

    if v_profile is null then
        raise exception 'no_idol';
    end if;

    insert into public.classic_secrets (user_id, difficulty, profile_id)
    values (v_uid, 'infinite', v_profile)
    on conflict (user_id, difficulty) do update
    set profile_id = excluded.profile_id;

    v_state := jsonb_build_object(
        'guesses', '[]'::jsonb,
        'status', 'in_progress',
        'group_filter', v_filter,
        'gen_filter', case when v_gens is null then 'null'::jsonb else to_jsonb(v_gens) end,
        'max_guesses', case when v_max is null then 'null'::jsonb else to_jsonb(v_max) end,
        'seen_ids', v_seen,
        'reuse_filters', v_reuse
    );

    insert into public.active_games (user_id, mode, difficulty, image_mode, state)
    values (v_uid, 'classic', 'infinite', '', v_state)
    on conflict (user_id, mode, difficulty, image_mode) do update
    set state = excluded.state, updated_at = now();

    return jsonb_build_object(
        'guesses', '[]'::jsonb,
        'status', 'in_progress',
        'group_filter', v_filter,
        'gen_filter', case when v_gens is null then 'null'::jsonb else to_jsonb(v_gens) end,
        'max_guesses', case when v_max is null then 'null'::jsonb else to_jsonb(v_max) end,
        'reuse_filters', v_reuse,
        'answer', null,
        'pool_version', public.classic_pool_version()
    );
end;
$function$;

revoke all on function public.start_classic_round(text, integer[], integer, boolean) from public;
grant execute on function public.start_classic_round(text, integer[], integer, boolean) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Encore: store filters on start, resume without replacing the song
-- ---------------------------------------------------------------------------
drop function if exists public.start_encore_round(text[], bigint[]);

create function public.start_encore_round(
    p_groups text[] default null,
    p_exclude bigint[] default '{}'::bigint[],
    p_group_type text default null,
    p_gens integer[] default null,
    p_selected_groups text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
    v_uid uuid := auth.uid();
    v_secret public.encore_secrets%rowtype;
    v_curr public.music_tracks%rowtype;
    v_next public.music_tracks%rowtype;
    v_exclude bigint[] := coalesce(p_exclude, '{}'::bigint[]);
    v_version bigint;
    v_group_type text;
    v_gens integer[];
    v_selected text[];
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    v_group_type := case
        when p_group_type in ('boy-group', 'girl-group', 'both') then p_group_type
        else 'both'
    end;
    select array_agg(distinct picked.g order by picked.g)
    into v_gens
    from unnest(coalesce(p_gens, array[2, 3, 4, 5]::integer[])) as picked(g)
    where picked.g in (2, 3, 4, 5);
    if v_gens is null then
        v_gens := array[2, 3, 4, 5]::integer[];
    end if;
    v_selected := coalesce(p_selected_groups, p_groups, '{}'::text[]);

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
            'guesses', '[]'::jsonb,
            'groups', to_jsonb(coalesce(p_groups, '{}'::text[])),
            'selected_groups', to_jsonb(v_selected),
            'group_type', v_group_type,
            'gens', to_jsonb(v_gens)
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
        'catalog_version', v_version,
        'status', 'playing',
        'stage', 1,
        'guesses', '[]'::jsonb,
        'groups', to_jsonb(coalesce(p_groups, '{}'::text[])),
        'selected_groups', to_jsonb(v_selected),
        'group_type', v_group_type,
        'gens', to_jsonb(v_gens)
    );
end;
$function$;

revoke all on function public.start_encore_round(text[], bigint[], text, integer[], text[]) from public;
grant execute on function public.start_encore_round(text[], bigint[], text, integer[], text[]) to anon, authenticated, service_role;

create or replace function public.resume_encore_round()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
    v_uid uuid := auth.uid();
    v_game public.active_games%rowtype;
    v_secret public.encore_secrets%rowtype;
    v_curr public.music_tracks%rowtype;
    v_next public.music_tracks%rowtype;
    v_version bigint;
    v_status text;
    v_stage integer;
    v_guesses jsonb;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    select * into v_game
    from public.active_games
    where user_id = v_uid
      and mode = 'encore'
      and difficulty = 'infinite'
      and image_mode = '';

    if not found then
        return null;
    end if;

    select * into v_secret
    from public.encore_secrets
    where user_id = v_uid and difficulty = 'infinite';

    if not found then
        return null;
    end if;

    select * into v_curr
    from public.music_tracks
    where id = v_secret.track_id;

    if v_curr.id is null or v_curr.preview_url is null then
        return null;
    end if;

    if v_secret.next_track_id is not null then
        select * into v_next
        from public.music_tracks
        where id = v_secret.next_track_id;
    end if;

    v_status := coalesce(v_game.state->>'status', 'playing');
    v_stage := coalesce((v_game.state->>'stage')::int, 1);
    v_guesses := coalesce(v_game.state->'guesses', '[]'::jsonb);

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
        'catalog_version', v_version,
        'status', v_status,
        'stage', v_stage,
        'guesses', v_guesses,
        'groups', coalesce(v_game.state->'groups', '[]'::jsonb),
        'selected_groups', coalesce(v_game.state->'selected_groups', v_game.state->'groups', '[]'::jsonb),
        'group_type', coalesce(v_game.state->>'group_type', 'both'),
        'gens', coalesce(v_game.state->'gens', '[2,3,4,5]'::jsonb),
        'answer', case
            when v_status in ('won', 'lost') then jsonb_build_object(
                'title', v_curr.title,
                'artist', v_curr.artist_name,
                'artwork_url', v_curr.artwork_url,
                'track_view_url', v_curr.track_view_url,
                'giphy_id', v_curr.giphy_id
            )
            else null
        end
    );
end;
$function$;

revoke all on function public.resume_encore_round() from public;
grant execute on function public.resume_encore_round() to anon, authenticated, service_role;

-- Preview failure still starts a replacement song, and keeps the saved filters.
create or replace function public.report_encore_preview_failure(
    p_difficulty text,
    p_groups text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
    v_uid uuid := auth.uid();
    v_secret public.encore_secrets%rowtype;
    v_state jsonb;
    v_groups text[];
    v_group_type text;
    v_gens integer[];
    v_selected text[];
    v_had_secret boolean := false;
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
    v_had_secret := found;

    if v_had_secret then
        update public.music_tracks
        set preview_failures = preview_failures + 1,
            playable = case
                when exists (
                    select 1
                    from public.encore_dailies ed
                    where ed.track_id = public.music_tracks.id
                      and ed.play_date >= current_date - 1
                ) then playable
                when preview_failures + 1 >= 2 then false
                else playable
            end
        where id = v_secret.track_id;
    end if;

    if p_difficulty = 'infinite' then
        update public.encore_secrets
        set next_track_id = null
        where user_id = v_uid and difficulty = 'infinite';

        select state into v_state
        from public.active_games
        where user_id = v_uid and mode = 'encore' and difficulty = 'infinite' and image_mode = '';

        v_groups := coalesce(
            p_groups,
            case
                when jsonb_typeof(v_state->'groups') = 'array'
                then array(select jsonb_array_elements_text(v_state->'groups'))
                else null
            end
        );
        v_group_type := v_state->>'group_type';
        if jsonb_typeof(v_state->'gens') = 'array' then
            v_gens := array(select (jsonb_array_elements_text(v_state->'gens'))::integer);
        end if;
        if jsonb_typeof(v_state->'selected_groups') = 'array' then
            v_selected := array(select jsonb_array_elements_text(v_state->'selected_groups'));
        end if;

        return public.start_encore_round(
            v_groups,
            case when v_had_secret then array[v_secret.track_id] else '{}'::bigint[] end,
            v_group_type,
            v_gens,
            v_selected
        );
    end if;

    return jsonb_build_object('retry', true);
end;
$function$;

-- ---------------------------------------------------------------------------
-- Overview: return saved filters, encore progress, and updated_at
-- ---------------------------------------------------------------------------
create or replace function public.get_my_overview()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
    v_uid uuid := auth.uid();
    v_profile public.profiles%rowtype;
    v_daily jsonb;
    v_streaks jsonb;
    v_games jsonb;
    v_ranked jsonb;
    v_placement integer := (public._duel_constants()->>'ranked_placement_games')::integer;
    v_cleaned_state jsonb;
    v_needs_update boolean;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    perform public.touch_profile();
    select * into v_profile from public.profiles where id = v_uid;

    select jsonb_build_object(
        'daily_id', d.id, 'guesses', to_jsonb(r.guesses), 'status', r.status,
        'guess_count', r.guess_count, 'absent_letters', to_jsonb(r.absent_letters),
        'answer', case when r.status in ('won', 'lost') then d.name else '' end
    ) into v_daily
    from public.dailies d
    left join public.daily_results r on r.daily_id = d.id and r.user_id = v_uid
    where (d.play_date at time zone 'Europe/Amsterdam')::date = public.amsterdam_today()
    order by d.play_date desc limit 1;

    select coalesce(jsonb_agg(jsonb_build_object(
        'mode', s.mode,
        'difficulty', s.difficulty,
        'image_mode', s.image_mode,
        'current_streak', public.apply_streak_decay(s.current_streak, s.last_played_on, s.mode, s.difficulty),
        'max_streak', s.max_streak,
        'total_games', s.total_games,
        'total_wins', s.total_wins,
        'guess_distribution', s.guess_distribution,
        'last_played_on', s.last_played_on,
        'imported_max_streak', s.imported_max_streak,
        'leaderboard_eligible', s.leaderboard_eligible,
        'win_guesses', s.win_guesses
    )), '[]'::jsonb) into v_streaks
    from public.player_streaks s where s.user_id = v_uid;

    update public.active_games
    set state = public.clean_deleted_idols(state, mode),
        updated_at = now()
    where user_id = v_uid
      and mode in ('infinite', 'hangul')
      and state->'issued_ids' is not null
      and jsonb_array_length(state->'issued_ids') > 0
      and state != public.clean_deleted_idols(state, mode);

    select coalesce(jsonb_agg(
        case
            when g.mode = 'classic' then jsonb_build_object(
                'mode', g.mode,
                'difficulty', g.difficulty,
                'image_mode', g.image_mode,
                'guesses', coalesce(g.state->'guesses', '[]'::jsonb),
                'status', g.state->>'status',
                'group_filter', g.state->>'group_filter',
                'gen_filter', g.state->'gen_filter',
                'max_guesses', g.state->'max_guesses',
                'reuse_filters', coalesce((g.state->>'reuse_filters')::boolean, false),
                'daily_id', g.state->'daily_id',
                'updated_at', g.updated_at,
                'answer', case
                    when g.state->>'status' in ('won', 'gave_up') then (
                        select public.classic_answer(s.profile_id)
                        from public.classic_secrets s
                        where s.user_id = g.user_id and s.difficulty = g.difficulty
                    )
                    else null
                end
            )
            when g.mode = 'encore' then jsonb_build_object(
                'mode', g.mode,
                'difficulty', g.difficulty,
                'image_mode', g.image_mode,
                'status', g.state->>'status',
                'stage', g.state->'stage',
                'guesses', coalesce(g.state->'guesses', '[]'::jsonb),
                'groups', coalesce(g.state->'groups', '[]'::jsonb),
                'selected_groups', coalesce(g.state->'selected_groups', g.state->'groups', '[]'::jsonb),
                'group_type', g.state->>'group_type',
                'gens', g.state->'gens',
                'updated_at', g.updated_at
            )
            else jsonb_build_object(
                'mode', g.mode, 'difficulty', g.difficulty, 'image_mode', g.image_mode,
                'guesses', coalesce(g.state->'guess_statuses', '[]'::jsonb),
                'guess_text', coalesce(g.state->'guesses', '[]'::jsonb),
                'hints_remaining', g.state->'hints_remaining',
                'skips_remaining', g.state->'skips_remaining',
                'last_outcome', g.state->'last_outcome',
                'queue', public.issued_idols(g.mode, g.state->'issued_ids', 0),
                'queue_index', coalesce((g.state->>'issued_index')::integer, 0),
                'visual_groups', coalesce(g.state->'visual_groups', '[]'::jsonb),
                'group_filter', g.state->>'group_filter',
                'gen_filter', g.state->'gen_filter',
                'updated_at', g.updated_at,
                'idol', (
                    select case
                        when idol is null then null
                        when nullif(g.state->>'hint_idol_id', '') is not null
                         and nullif(g.state->>'hint_idol_id', '') = nullif(g.state->>'current_idol_id', '')
                        then idol || jsonb_build_object('group_name', (
                            case
                                when g.mode = 'hangul' then (
                                    select h.group_name from public.hangul_idols h
                                    where h.id = nullif(g.state->>'current_idol_id', '')::integer
                                )
                                else (
                                    select u.group_name from public.unlimited_images u
                                    where u.id = nullif(g.state->>'current_idol_id', '')::integer
                                )
                            end
                        ))
                        else idol
                    end
                    from (
                        select public.public_idol(g.mode, nullif(g.state->>'current_idol_id', '')::integer) as idol
                    ) looked_up
                )
            )
        end
    ), '[]'::jsonb) into v_games
    from public.active_games g where g.user_id = v_uid;

    select jsonb_build_object(
        'rating', case when r.games_played >= v_placement then r.rating end,
        'wins', r.wins,
        'losses', r.losses,
        'games_played', r.games_played
    )
    into v_ranked
    from public.player_ratings r
    where r.user_id = v_uid;

    v_ranked := coalesce(v_ranked, jsonb_build_object(
        'rating', null,
        'wins', 0,
        'losses', 0,
        'games_played', 0
    ));

    return jsonb_build_object(
        'profile', jsonb_build_object(
            'id', v_profile.id, 'nickname', v_profile.nickname, 'avatar_url', v_profile.avatar_url,
            'is_anonymous', public.caller_is_anonymous(), 'input_mode', v_profile.input_mode,
            'theme', v_profile.theme, 'difficulty', v_profile.difficulty, 'image_mode', v_profile.image_mode,
            'group_filter', v_profile.group_filter, 'gen_filter', v_profile.gen_filter,
            'hangul_group_filter', v_profile.hangul_group_filter, 'game_mode', v_profile.game_mode,
            'seen_notices', v_profile.seen_notices, 'nickname_changed_at', v_profile.nickname_changed_at,
            'legacy_imported_at', v_profile.legacy_imported_at, 'created_at', v_profile.created_at,
            'badges', public._player_badges_json(v_uid)
        ),
        'streaks', v_streaks,
        'daily', v_daily,
        'active_games', v_games,
        'ranked', v_ranked
    );
end;
$function$;

grant execute on function public.get_my_overview() to authenticated;
grant execute on function public.start_infinite_round(text, text, text, integer[], integer, text[], boolean, text[]) to anon, authenticated, service_role;
grant execute on function public.bind_or_issue_round(text, text, text, text, integer[], integer, text[], boolean) to anon, authenticated, service_role;
grant execute on function public.report_encore_preview_failure(text, text[]) to anon, authenticated, service_role;

commit;
