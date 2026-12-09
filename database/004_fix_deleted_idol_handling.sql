-- Migration: Fix deleted idol handling
-- Description: Prevents crashes when idols are deleted from unlimited_images or hangul_idols
--              after being issued to players. Adds self-healing to remove deleted idol IDs
--              from active_games.state and filters nulls from queue results.
--
-- Background: When an idol is deleted but its ID remains in state->'issued_ids',
--             public_idol() returns NULL, causing TypeError crashes in the client
--             when it tries to access .id on null queue entries.

-- ============================================================================
-- 1. Fix issued_idols to filter out null results
-- ============================================================================

create or replace function public.issued_idols(p_mode text, p_ids jsonb, p_from integer default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  -- Filter out nulls from the aggregation so deleted idols don't appear in queues
  select coalesce(jsonb_agg(idol order by t.ord), '[]'::jsonb)
  from jsonb_array_elements_text(coalesce(p_ids, '[]'::jsonb)) with ordinality as t(id, ord)
  cross join lateral (
    select public.public_idol(p_mode, t.id::integer) as idol
  ) lookup
  where t.ord > coalesce(p_from, 0)
    and lookup.idol is not null;  -- Skip nulls (deleted idols)
$$;

-- ============================================================================
-- 2. Add helper function to clean deleted idol IDs from active_games state
-- ============================================================================

create or replace function public.clean_deleted_idols(p_state jsonb, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_issued_ids jsonb;
  v_issued_index integer;
  v_current_idol_id integer;
  v_cleaned_ids jsonb := '[]'::jsonb;
  v_removed_before_cursor integer := 0;
  v_id integer;
  v_exists boolean;
  v_i integer;
  v_len integer;
begin
  -- Extract current state
  v_issued_ids := coalesce(p_state->'issued_ids', '[]'::jsonb);
  v_issued_index := coalesce((p_state->>'issued_index')::integer, 0);
  v_current_idol_id := nullif(p_state->>'current_idol_id', '')::integer;
  
  v_len := jsonb_array_length(v_issued_ids);
  if v_len = 0 then
    return p_state;
  end if;
  
  -- Check each issued ID and keep only those that still exist
  for v_i in 0..(v_len - 1) loop
    v_id := (v_issued_ids->>v_i)::integer;
    v_exists := false;
    
    -- Check if the idol still exists in the appropriate table
    if p_mode = 'infinite' then
      select exists(select 1 from public.unlimited_images where id = v_id) into v_exists;
    elsif p_mode = 'hangul' then
      select exists(select 1 from public.hangul_idols where id = v_id) into v_exists;
    end if;
    
    if v_exists then
      -- Keep this ID
      v_cleaned_ids := v_cleaned_ids || to_jsonb(v_id);
    else
      -- This idol was deleted
      if v_i < v_issued_index then
        -- It was before the cursor, so we need to shift the index down
        v_removed_before_cursor := v_removed_before_cursor + 1;
      end if;
      
      -- If the current idol was deleted, we need to reset the round
      if v_current_idol_id = v_id then
        v_current_idol_id := null;
      end if;
    end if;
  end loop;
  
  -- Update the state with cleaned IDs
  p_state := p_state || jsonb_build_object('issued_ids', v_cleaned_ids);
  
  -- Adjust issued_index
  if v_removed_before_cursor > 0 then
    v_issued_index := greatest(0, v_issued_index - v_removed_before_cursor);
    p_state := p_state || jsonb_build_object('issued_index', v_issued_index);
  end if;
  
  -- If current_idol_id was deleted, reset the round state
  if v_current_idol_id is null and (p_state->>'current_idol_id') is not null then
    p_state := p_state || jsonb_build_object(
      'current_idol_id', null,
      'guesses', '[]'::jsonb,
      'guess_statuses', '[]'::jsonb,
      'last_outcome', null,
      'skip_armed', false
    );
    -- Remove hint_idol_id if it was set
    if p_state ? 'hint_idol_id' then
      p_state := p_state - 'hint_idol_id';
    end if;
  end if;
  
  return p_state;
end;
$$;

-- ============================================================================
-- 3. Update get_my_overview to clean deleted idols before building game state
-- ============================================================================
-- NOTE: This version MUST be applied AFTER PR #104's 001_fix_daily_streaks.sql
-- because it includes the apply_streak_decay() call from that migration.

create or replace function public.get_my_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
    
    -- Get daily game state
    select jsonb_build_object(
        'daily_id', d.id, 'guesses', to_jsonb(r.guesses), 'status', r.status,
        'guess_count', r.guess_count, 'absent_letters', to_jsonb(r.absent_letters),
        'answer', case when r.status in ('won', 'lost') then d.name else '' end
    ) into v_daily
    from public.dailies d
    left join public.daily_results r on r.daily_id = d.id and r.user_id = v_uid
    where (d.play_date at time zone 'Europe/Amsterdam')::date = public.amsterdam_today()
    order by d.play_date desc limit 1;
    
    -- Get streaks with decay applied (from PR #104)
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
    
    -- Get and clean active games
    -- First, clean deleted idols from infinite and hangul games
    update public.active_games
    set state = public.clean_deleted_idols(state, mode),
        updated_at = now()
    where user_id = v_uid
      and mode in ('infinite', 'hangul')
      and state->'issued_ids' is not null
      and jsonb_array_length(state->'issued_ids') > 0
      and state != public.clean_deleted_idols(state, mode);
    
    -- Now build the games state with cleaned data
    select coalesce(jsonb_agg(
        case
            when g.mode = 'classic' then jsonb_build_object(
                'mode', g.mode,
                'difficulty', g.difficulty,
                'image_mode', g.image_mode,
                'guesses', coalesce(g.state->'guesses', '[]'::jsonb),
                'status', g.state->>'status',
                'group_filter', g.state->>'group_filter','gen_filter', g.state->'gen_filter','max_guesses', g.state->'max_guesses',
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
                'mode', g.mode, 'difficulty', g.difficulty, 'image_mode', g.image_mode,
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
    
    -- Get ranked stats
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
            'legacy_imported_at', v_profile.legacy_imported_at, 'created_at', v_profile.created_at
        ),
        'streaks', v_streaks,
        'daily', v_daily,
        'active_games', v_games,
        'ranked', v_ranked
    );
end;
$$;

-- Grant execute permissions
grant execute on function public.issued_idols(text, jsonb, integer) to authenticated;
grant execute on function public.clean_deleted_idols(jsonb, text) to authenticated;
grant execute on function public.get_my_overview() to authenticated;

-- ============================================================================
-- Notes:
-- ============================================================================
-- 1. issued_idols now filters out nulls so deleted idols never appear in queues
-- 2. clean_deleted_idols removes invalid IDs from state and adjusts the cursor
-- 3. get_my_overview calls clean_deleted_idols before building game objects
-- 4. This migration is idempotent - safe to run multiple times
-- 5. The self-healing happens automatically on each get_my_overview call
-- 6. IMPORTANT: This migration must be applied AFTER PR #104's 001_fix_daily_streaks.sql
--    because it uses the apply_streak_decay() function defined in that migration
