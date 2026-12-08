-- Repair Script: Rebuild daily player_streaks from daily_results
-- Date: 2026-12-08
-- Description: Idempotent script to fix existing daily streaks affected by Bug A
-- This script recalculates streaks based on the actual play_date of each daily

-- This script is idempotent and safe to run multiple times
-- It rebuilds daily mode player_streaks (mode='daily') from daily_results

DO $$
DECLARE
  v_user_id uuid;
  v_daily_id bigint;
  v_play_date date;
  v_won boolean;
  v_guess_count integer;
  v_sorted_results record;
  v_current_streak integer;
  v_max_streak integer;
  v_total_games integer;
  v_total_wins integer;
  v_guess_dist jsonb;
  v_last_date date;
  v_key text;
BEGIN
  RAISE NOTICE 'Starting daily streaks repair...';
  
  -- Process each user who has daily results
  FOR v_user_id IN 
    SELECT DISTINCT user_id 
    FROM public.daily_results 
    WHERE status IN ('won', 'lost')
    ORDER BY user_id
  LOOP
    -- Initialize counters
    v_current_streak := 0;
    v_max_streak := 0;
    v_total_games := 0;
    v_total_wins := 0;
    v_guess_dist := '{}'::jsonb;
    v_last_date := NULL;
    
    -- Process daily results for this user in chronological order by play_date
    FOR v_sorted_results IN
      SELECT 
        dr.daily_id,
        dr.status,
        dr.guess_count,
        (d.play_date at time zone 'Europe/Amsterdam')::date as play_date
      FROM public.daily_results dr
      JOIN public.dailies d ON d.id = dr.daily_id
      WHERE dr.user_id = v_user_id
        AND dr.status IN ('won', 'lost')
      ORDER BY (d.play_date at time zone 'Europe/Amsterdam')::date ASC
    LOOP
      v_play_date := v_sorted_results.play_date;
      v_won := v_sorted_results.status = 'won';
      v_guess_count := v_sorted_results.guess_count;
      
      -- Update streak based on consecutive days
      IF v_won THEN
        IF v_last_date IS NULL OR v_last_date = v_play_date - 1 THEN
          v_current_streak := v_current_streak + 1;
        ELSE
          v_current_streak := 1;
        END IF;
        v_total_wins := v_total_wins + 1;
        
        -- Update guess distribution for wins
        IF v_guess_count BETWEEN 1 AND 6 THEN
          v_key := v_guess_count::text;
          v_guess_dist := v_guess_dist || jsonb_build_object(
            v_key, 
            coalesce((v_guess_dist->>v_key)::int, 0) + 1
          );
        END IF;
      ELSE
        v_current_streak := 0;
      END IF;
      
      v_total_games := v_total_games + 1;
      v_max_streak := greatest(v_max_streak, v_current_streak);
      v_last_date := v_play_date;
    END LOOP;
    
    -- Update or insert the player_streaks row for this user
    INSERT INTO public.player_streaks (
      user_id, 
      mode, 
      difficulty, 
      image_mode, 
      current_streak, 
      max_streak, 
      total_games, 
      total_wins, 
      guess_distribution, 
      last_played_on,
      imported_max_streak,
      leaderboard_eligible,
      win_guesses
    )
    VALUES (
      v_user_id,
      'daily',
      '',
      '',
      v_current_streak,
      v_max_streak,
      v_total_games,
      v_total_wins,
      v_guess_dist,
      v_last_date,
      0,
      true,
      0
    )
    ON CONFLICT (user_id, mode, difficulty, image_mode) 
    DO UPDATE SET
      current_streak = EXCLUDED.current_streak,
      max_streak = greatest(player_streaks.imported_max_streak, EXCLUDED.max_streak),
      total_games = EXCLUDED.total_games,
      total_wins = EXCLUDED.total_wins,
      guess_distribution = EXCLUDED.guess_distribution,
      last_played_on = EXCLUDED.last_played_on,
      updated_at = now();
    
    RAISE NOTICE 'Fixed user %: streak=%, max=%, games=%, wins=%', 
      v_user_id, v_current_streak, v_max_streak, v_total_games, v_total_wins;
  END LOOP;
  
  RAISE NOTICE 'Daily streaks repair complete!';
END $$;

-- Similar repair for classic daily mode
DO $$
DECLARE
  v_user_id uuid;
  v_daily_id bigint;
  v_play_date date;
  v_won boolean;
  v_guess_count integer;
  v_sorted_results record;
  v_current_streak integer;
  v_max_streak integer;
  v_total_games integer;
  v_total_wins integer;
  v_win_guesses integer;
  v_last_date date;
BEGIN
  RAISE NOTICE 'Starting classic daily streaks repair...';
  
  -- Process each user who has classic daily results
  FOR v_user_id IN 
    SELECT DISTINCT user_id 
    FROM public.classic_results 
    WHERE mode = 'daily'
    ORDER BY user_id
  LOOP
    -- Initialize counters
    v_current_streak := 0;
    v_max_streak := 0;
    v_total_games := 0;
    v_total_wins := 0;
    v_win_guesses := 0;
    v_last_date := NULL;
    
    -- Process classic daily results for this user in chronological order by play_date
    FOR v_sorted_results IN
      SELECT 
        cr.daily_id,
        cr.gave_up,
        cr.guess_count,
        (cd.play_date at time zone 'Europe/Amsterdam')::date as play_date
      FROM public.classic_results cr
      JOIN public.classic_dailies cd ON cd.id = cr.daily_id
      WHERE cr.user_id = v_user_id
        AND cr.mode = 'daily'
      ORDER BY (cd.play_date at time zone 'Europe/Amsterdam')::date ASC
    LOOP
      v_play_date := v_sorted_results.play_date;
      v_won := NOT v_sorted_results.gave_up;
      v_guess_count := v_sorted_results.guess_count;
      
      -- Update streak based on consecutive days
      IF v_won THEN
        IF v_last_date IS NULL OR v_last_date = v_play_date - 1 THEN
          v_current_streak := v_current_streak + 1;
        ELSE
          v_current_streak := 1;
        END IF;
        v_total_wins := v_total_wins + 1;
        v_win_guesses := v_win_guesses + v_guess_count;
      ELSE
        v_current_streak := 0;
      END IF;
      
      v_total_games := v_total_games + 1;
      v_max_streak := greatest(v_max_streak, v_current_streak);
      v_last_date := v_play_date;
    END LOOP;
    
    -- Update or insert the player_streaks row for this user
    INSERT INTO public.player_streaks (
      user_id, 
      mode, 
      difficulty, 
      image_mode, 
      current_streak, 
      max_streak, 
      total_games, 
      total_wins, 
      guess_distribution, 
      last_played_on,
      imported_max_streak,
      leaderboard_eligible,
      win_guesses
    )
    VALUES (
      v_user_id,
      'classic',
      'daily',
      '',
      v_current_streak,
      v_max_streak,
      v_total_games,
      v_total_wins,
      '{}'::jsonb,
      v_last_date,
      0,
      true,
      v_win_guesses
    )
    ON CONFLICT (user_id, mode, difficulty, image_mode) 
    DO UPDATE SET
      current_streak = EXCLUDED.current_streak,
      max_streak = greatest(player_streaks.imported_max_streak, EXCLUDED.max_streak),
      total_games = EXCLUDED.total_games,
      total_wins = EXCLUDED.total_wins,
      win_guesses = EXCLUDED.win_guesses,
      last_played_on = EXCLUDED.last_played_on,
      updated_at = now();
    
    RAISE NOTICE 'Fixed classic daily user %: streak=%, max=%, games=%, wins=%', 
      v_user_id, v_current_streak, v_max_streak, v_total_games, v_total_wins;
  END LOOP;
  
  RAISE NOTICE 'Classic daily streaks repair complete!';
END $$;
