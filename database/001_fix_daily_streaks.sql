
-- Migration: Fix daily streak date stamping and decay logic
-- Date: 2026-12-08
-- Description: Fixes Bug A (daily streaks stamped with wrong date) and Bug B (streaks don't decay)

-- Bug A Fix: Update apply_player_streak to accept play_date parameter
-- This allows streaks to be stamped with the correct date for the daily being played
CREATE OR REPLACE FUNCTION public.apply_player_streak(
  p_user uuid, 
  p_mode text, 
  p_difficulty text, 
  p_image_mode text, 
  p_won boolean, 
  p_guess_count integer,
  p_play_date date DEFAULT NULL
)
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
  v_calendar boolean := p_mode = 'daily' or (p_mode = 'classic' and coalesce(p_difficulty, '') = 'daily');
begin
  insert into public.player_streaks (user_id, mode, difficulty, image_mode, leaderboard_eligible)
  values (p_user, p_mode, coalesce(p_difficulty, ''), coalesce(p_image_mode, ''), true)
  on conflict (user_id, mode, difficulty, image_mode) do update set leaderboard_eligible = true
  returning * into v_row;

  select * into v_row from public.player_streaks
  where user_id = p_user and mode = p_mode and difficulty = coalesce(p_difficulty, '') and image_mode = coalesce(p_image_mode, '');

  -- Early return: already played this date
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
    if p_mode = 'classic' and coalesce(p_guess_count, 0) > 0 then
      v_row.win_guesses := v_row.win_guesses + p_guess_count;
    end if;
    if p_mode = 'daily' and p_guess_count between 1 and 6 then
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

-- Update submit_daily_guess to pass play_date to apply_player_streak
CREATE OR REPLACE FUNCTION public.submit_daily_guess(p_guess text, p_daily_id bigint DEFAULT NULL::bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_daily public.dailies%rowtype;
  v_result public.daily_results%rowtype;
  v_correct boolean;
  v_count integer;
  v_status text;
  v_answer text := null;
  v_absent text[];
  v_streak jsonb := null;
  v_guesses text[];
  v_play_date date;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  
  -- Get the daily and extract its play_date
  if p_daily_id is null then
    select * into v_daily from public.dailies d
    where (d.play_date at time zone 'Europe/Amsterdam')::date = public.amsterdam_today()
    order by d.play_date desc limit 1;
  else
    select * into v_daily from public.dailies where id = p_daily_id;
  end if;
  
  if v_daily.id is null then raise exception 'no_daily'; end if;
  
  -- Extract the play date in Amsterdam timezone
  v_play_date := (v_daily.play_date at time zone 'Europe/Amsterdam')::date;
  
  insert into public.profiles (id) values (v_uid) on conflict do nothing;
  
  select * into v_result from public.daily_results
  where user_id = v_uid and daily_id = v_daily.id for update;
  
  if v_result.user_id is not null and v_result.status in ('won', 'lost') then
    return jsonb_build_object(
      'correct', v_result.status = 'won', 
      'status', v_result.status,
      'answer', public.norm_guess(v_daily.name),
      'absent_letters', to_jsonb(v_result.absent_letters),
      'guess_count', v_result.guess_count, 
      'guesses', to_jsonb(v_result.guesses),
      'streak', null, 
      'already_finished', true, 
      'prompt_guest', false
    );
  end if;
  
  v_guesses := coalesce(v_result.guesses, '{}');
  if cardinality(v_guesses) >= 6 then raise exception 'no_guesses_left'; end if;
  
  v_correct := public.guess_matches(p_guess, v_daily.name, null);
  v_absent := public.absent_letters(p_guess, v_daily.name);
  v_guesses := v_guesses || public.norm_guess(p_guess);
  v_count := cardinality(v_guesses);
  
  if v_correct then
    v_status := 'won'; 
    v_answer := public.norm_guess(v_daily.name);
    -- Pass the play_date to apply_player_streak
    v_streak := public.apply_player_streak(v_uid, 'daily', '', '', true, v_count, v_play_date);
  elsif v_count >= 6 then
    v_status := 'lost'; 
    v_answer := public.norm_guess(v_daily.name);
    -- Pass the play_date to apply_player_streak
    v_streak := public.apply_player_streak(v_uid, 'daily', '', '', false, v_count, v_play_date);
  else
    v_status := 'in_progress';
  end if;
  
  insert into public.daily_results (user_id, daily_id, guesses, status, guess_count, absent_letters)
  values (v_uid, v_daily.id, v_guesses, v_status, v_count, coalesce(v_result.absent_letters, '{}') || v_absent)
  on conflict (user_id, daily_id) do update set
    guesses = excluded.guesses, 
    status = excluded.status, 
    guess_count = excluded.guess_count,
    absent_letters = excluded.absent_letters, 
    updated_at = now();
    
  if v_status in ('won', 'lost') then
    insert into public.guess_tracking (session_id, image_id, guesses, guess_text, is_correct, guess_number, user_id)
    values (v_uid, v_daily.id::integer, to_jsonb(v_guesses), array_to_string(v_guesses, ', '), v_status = 'won', v_count, v_uid);
  end if;
  
  return jsonb_build_object(
    'correct', v_correct, 
    'status', v_status, 
    'answer', v_answer,
    'absent_letters', to_jsonb(v_absent), 
    'guess_count', v_count,
    'guesses', to_jsonb(v_guesses), 
    'streak', v_streak, 
    'already_finished', false,
    'prompt_guest', public.caller_is_anonymous() and v_status in ('won', 'lost')
  );
end;
$function$;

-- Update submit_classic_guess to pass play_date for classic daily mode
CREATE OR REPLACE FUNCTION public.submit_classic_guess(p_difficulty text, p_guess_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_state jsonb;
    v_answer bigint;
    v_feedback jsonb;
    v_guesses jsonb;
    v_status text;
    v_solved boolean;
    v_streak jsonb;
    v_max integer;
    v_play_date date;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if p_difficulty not in ('daily', 'infinite') then raise exception 'invalid_mode'; end if;

    select state into v_state from public.active_games
    where user_id = v_uid and mode = 'classic' and difficulty = p_difficulty and image_mode = ''
    for update;

    if v_state is null or v_state->>'status' is distinct from 'in_progress' then raise exception 'no_active_game'; end if;

    if exists (
        select 1 from jsonb_array_elements(coalesce(v_state->'guesses', '[]'::jsonb)) guess
        where (guess->>'id')::bigint = p_guess_id
    ) then raise exception 'already_guessed'; end if;

    select profile_id into v_answer from public.classic_secrets where user_id = v_uid and difficulty = p_difficulty;
    if v_answer is null then raise exception 'no_active_game'; end if;

    if p_difficulty = 'infinite'
       and jsonb_typeof(v_state->'gen_filter') = 'array'
       and not exists (
            select 1
            from public.idol_profiles p
            join public.unlimited_images u on u.id = p.image_id
            where p.id = p_guess_id
              and u.gen in (
                  select picked.value::integer
                  from jsonb_array_elements_text(v_state->'gen_filter') as picked(value)
                  where picked.value ~ '^[2-5]$'
              )
       )
    then
        raise exception 'idol_outside_filter';
    end if;

    v_feedback := public.classic_feedback(p_guess_id, v_answer);
    v_solved := p_guess_id = v_answer;
    v_guesses := coalesce(v_state->'guesses', '[]'::jsonb) || jsonb_build_array(v_feedback);
    v_max := case
        when p_difficulty = 'infinite' and v_state->>'max_guesses' in ('4', '6', '8', '10')
        then (v_state->>'max_guesses')::integer
        else null
    end;
    v_status := case
        when v_solved then 'won'
        when v_max is not null and jsonb_array_length(v_guesses) >= v_max then 'gave_up'
        else 'in_progress'
    end;
    v_state := jsonb_set(jsonb_set(v_state, '{guesses}', v_guesses), '{status}', to_jsonb(v_status));

    if v_status in ('won', 'gave_up') and p_difficulty = 'infinite' then
        v_state := jsonb_set(v_state, '{seen_ids}', public.classic_push_seen(v_state->'seen_ids', v_answer));
    end if;

    update public.active_games set state = v_state, updated_at = now()
    where user_id = v_uid and mode = 'classic' and difficulty = p_difficulty and image_mode = '';

    if v_status = 'won' then
        if p_difficulty = 'daily' then
            -- Get the play_date from classic_dailies
            select (cd.play_date at time zone 'Europe/Amsterdam')::date into v_play_date
            from public.classic_dailies cd
            where cd.id = nullif(v_state->>'daily_id', '')::bigint;
            
            insert into public.classic_results (mode, daily_id, profile_id, user_id, guess_count, gave_up)
            values (
                p_difficulty,
                nullif(v_state->>'daily_id', '')::bigint,
                v_answer,
                v_uid,
                jsonb_array_length(v_guesses),
                false
            );
        end if;
        -- Pass the play_date for classic daily mode
        v_streak := public.apply_player_streak(v_uid, 'classic', p_difficulty, '', true, jsonb_array_length(v_guesses), v_play_date);
    elsif v_status = 'gave_up' then
        if p_difficulty = 'daily' then
            -- Get the play_date from classic_dailies
            select (cd.play_date at time zone 'Europe/Amsterdam')::date into v_play_date
            from public.classic_dailies cd
            where cd.id = nullif(v_state->>'daily_id', '')::bigint;
        end if;
        v_streak := public.apply_player_streak(v_uid, 'classic', p_difficulty, '', false, jsonb_array_length(v_guesses), v_play_date);
    end if;

    return jsonb_build_object(
        'guess', v_feedback,
        'solved', v_solved,
        'guesses', v_guesses,
        'status', v_status,
        'answer', case when v_status in ('won', 'gave_up') then public.classic_answer(v_answer) else null end,
        'streak', v_streak
    );
end;
$function$;

-- Update give_up_classic to pass play_date for classic daily mode
CREATE OR REPLACE FUNCTION public.give_up_classic(p_difficulty text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_state jsonb;
    v_answer bigint;
    v_guesses jsonb;
    v_streak jsonb;
    v_play_date date;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if p_difficulty not in ('daily', 'infinite') then raise exception 'invalid_mode'; end if;

    select state into v_state from public.active_games
    where user_id = v_uid and mode = 'classic' and difficulty = p_difficulty and image_mode = ''
    for update;

    if v_state is null or v_state->>'status' is distinct from 'in_progress' then raise exception 'no_active_game'; end if;

    select profile_id into v_answer from public.classic_secrets where user_id = v_uid and difficulty = p_difficulty;
    if v_answer is null then raise exception 'no_active_game'; end if;

    v_guesses := coalesce(v_state->'guesses', '[]'::jsonb);
    v_state := jsonb_set(v_state, '{status}', '"gave_up"'::jsonb);
    if p_difficulty = 'infinite' then
        v_state := jsonb_set(v_state, '{seen_ids}', public.classic_push_seen(v_state->'seen_ids', v_answer));
    end if;

    update public.active_games set state = v_state, updated_at = now()
    where user_id = v_uid and mode = 'classic' and difficulty = p_difficulty and image_mode = '';

    if p_difficulty = 'daily' then
        -- Get the play_date from classic_dailies
        select (cd.play_date at time zone 'Europe/Amsterdam')::date into v_play_date
        from public.classic_dailies cd
        where cd.id = nullif(v_state->>'daily_id', '')::bigint;
        
        insert into public.classic_results (mode, daily_id, profile_id, user_id, guess_count, gave_up)
        values (
            p_difficulty,
            nullif(v_state->>'daily_id', '')::bigint,
            v_answer,
            v_uid,
            jsonb_array_length(v_guesses),
            true
        );
    end if;

    -- Pass the play_date for classic daily mode
    v_streak := public.apply_player_streak(v_uid, 'classic', p_difficulty, '', false, jsonb_array_length(v_guesses), v_play_date);

    return jsonb_build_object(
        'guess', null, 
        'solved', false, 
        'guesses', v_guesses, 
        'status', 'gave_up', 
        'answer', public.classic_answer(v_answer), 
        'streak', v_streak
    );
end;
$function$;

-- Bug B Fix: Helper function to calculate decayed streak
CREATE OR REPLACE FUNCTION public.apply_streak_decay(
  p_current_streak integer,
  p_last_played_on date,
  p_mode text,
  p_difficulty text
)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  select case
    when p_mode = 'daily' or (p_mode = 'classic' and coalesce(p_difficulty, '') = 'daily')
    then case
      when p_last_played_on < public.amsterdam_today() - 1
      then 0
      else p_current_streak
    end
    else p_current_streak
  end;
$function$;

-- Bug B Fix: Update get_my_overview to return decayed streaks
CREATE OR REPLACE FUNCTION public.get_my_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
    v_profile public.profiles%rowtype;
    v_daily jsonb;
    v_streaks jsonb;
    v_games jsonb;
    v_ranked jsonb;
    v_placement integer := (public._duel_constants()->>'ranked_placement_games')::integer;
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
    
    -- Apply streak decay when reading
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
                'daily_id', g.state->'daily_id',
                'answer', case
                    when g.state->>'status' in ('won', 'gave_up') then (
                        select public.classic_answer(s.profile_id)
                        from public.classic_secrets s
                        where s.user_id = g.user_id and s.difficulty = g.difficulty
                    )
                    else null
                end
            )
            else jsonb_build_object(
                'mode', g.mode, 
                'difficulty', g.difficulty, 
                'image_mode', g.image_mode,
                'guesses', coalesce(g.state->'guess_statuses', '[]'::jsonb),
                'guess_text', coalesce(g.state->'guesses', '[]'::jsonb),
                'hints_remaining', g.state->'hints_remaining',
                'skips_remaining', g.state->'skips_remaining',
                'last_outcome', g.state->'last_outcome',
                'queue', public.issued_idols(g.mode, g.state->'issued_ids', 0),
                'queue_index', coalesce((g.state->>'issued_index')::integer, 0),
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
            'id', v_profile.id, 
            'nickname', v_profile.nickname, 
            'avatar_url', v_profile.avatar_url,
            'is_anonymous', public.caller_is_anonymous(), 
            'input_mode', v_profile.input_mode,
            'theme', v_profile.theme, 
            'difficulty', v_profile.difficulty, 
            'image_mode', v_profile.image_mode,
            'group_filter', v_profile.group_filter, 
            'gen_filter', v_profile.gen_filter,
            'hangul_group_filter', v_profile.hangul_group_filter, 
            'game_mode', v_profile.game_mode,
            'seen_notices', v_profile.seen_notices, 
            'nickname_changed_at', v_profile.nickname_changed_at,
            'legacy_imported_at', v_profile.legacy_imported_at, 
            'created_at', v_profile.created_at
        ),
        'streaks', v_streaks,
        'daily', v_daily,
        'active_games', v_games,
        'ranked', v_ranked
    );
end;
$function$;



-- ADDED (not in PR #104): drop the old 6-arg overload, otherwise every 6-arg caller fails with 42725 'function is not unique'
DROP FUNCTION IF EXISTS public.apply_player_streak(uuid, text, text, text, boolean, integer);
