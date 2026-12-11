-- 002b: set-based replacement for 002_repair_daily_streaks.sql
-- Same semantics as 002 (streak = consecutive Amsterdam calendar days of wins, a loss resets,
-- max_streak = greatest(imported_max_streak, recomputed max), totals/last_played_on rebuilt from results)
-- but: single pass (no per-user loop => no seq scan of classic_results per user), skips NULL user_id
-- (classic_results.user_id is ON DELETE SET NULL), writes ONLY rows whose values actually change
-- (idempotent: a second run updates 0 rows), emits 2 NOTICEs instead of ~100k.
-- Locks: row locks only on the player_streaks rows that change; no table lock.

DO $$
DECLARE
  n_daily integer;
  n_classic integer;
BEGIN
  ---------------------------------------------------------------- daily (visual)
  WITH r AS (
    SELECT dr.user_id, dr.daily_id, dr.status = 'won' AS won, dr.guess_count AS gc,
           (d.play_date AT TIME ZONE 'Europe/Amsterdam')::date AS pd
    FROM public.daily_results dr
    JOIN public.dailies d ON d.id = dr.daily_id
    WHERE dr.status IN ('won', 'lost') AND dr.user_id IS NOT NULL
  ), l AS (
    SELECT r.*, lag(won) OVER w AS lw, lag(pd) OVER w AS lpd
    FROM r WINDOW w AS (PARTITION BY user_id ORDER BY pd, daily_id)
  ), g AS (
    SELECT l.*, sum(CASE WHEN won AND NOT coalesce(lw AND lpd = pd - 1, false) THEN 1 ELSE 0 END)
                  OVER (PARTITION BY user_id ORDER BY pd, daily_id) AS run
    FROM l
  ), s AS (
    SELECT g.*,
           CASE WHEN won THEN row_number() OVER (PARTITION BY user_id, run ORDER BY pd, daily_id) ELSE 0 END AS streak,
           row_number() OVER (PARTITION BY user_id ORDER BY pd DESC, daily_id DESC) AS rn_last
    FROM g
  ), dist AS (
    SELECT user_id, jsonb_object_agg(gc::text, c) AS d
    FROM (SELECT user_id, gc, count(*) AS c FROM s WHERE won AND gc BETWEEN 1 AND 6 GROUP BY user_id, gc) x
    GROUP BY user_id
  ), calc AS (
    SELECT s.user_id,
           max(streak) AS max_streak,
           max(streak) FILTER (WHERE rn_last = 1) AS current_streak,
           count(*) AS total_games,
           count(*) FILTER (WHERE won) AS total_wins,
           max(pd) AS last_played_on,
           '{"1":0,"2":0,"3":0,"4":0,"5":0,"6":0}'::jsonb || coalesce(dist.d, '{}'::jsonb) AS guess_distribution
    FROM s LEFT JOIN dist ON dist.user_id = s.user_id
    GROUP BY s.user_id, dist.d
  ), up AS (
    INSERT INTO public.player_streaks AS p
      (user_id, mode, difficulty, image_mode, current_streak, max_streak, total_games, total_wins,
       guess_distribution, last_played_on, imported_max_streak, leaderboard_eligible, win_guesses)
    SELECT user_id, 'daily', '', '', current_streak, max_streak, total_games, total_wins,
           guess_distribution, last_played_on, 0, true, 0
    FROM calc
    ON CONFLICT (user_id, mode, difficulty, image_mode) DO UPDATE SET
      current_streak = EXCLUDED.current_streak,
      max_streak = greatest(p.imported_max_streak, EXCLUDED.max_streak),
      total_games = EXCLUDED.total_games,
      total_wins = EXCLUDED.total_wins,
      guess_distribution = EXCLUDED.guess_distribution,
      last_played_on = EXCLUDED.last_played_on,
      updated_at = now()
    WHERE (p.current_streak, p.max_streak, p.total_games, p.total_wins, p.last_played_on, p.guess_distribution)
          IS DISTINCT FROM
          (EXCLUDED.current_streak, greatest(p.imported_max_streak, EXCLUDED.max_streak), EXCLUDED.total_games,
           EXCLUDED.total_wins, EXCLUDED.last_played_on, EXCLUDED.guess_distribution)
    RETURNING 1
  )
  SELECT count(*) INTO n_daily FROM up;

  ---------------------------------------------------------------- classic daily
  WITH r AS (
    SELECT cr.user_id, cr.daily_id, NOT cr.gave_up AS won, cr.guess_count AS gc,
           (cd.play_date AT TIME ZONE 'Europe/Amsterdam')::date AS pd
    FROM public.classic_results cr
    JOIN public.classic_dailies cd ON cd.id = cr.daily_id
    WHERE cr.mode = 'daily' AND cr.user_id IS NOT NULL
  ), l AS (
    SELECT r.*, lag(won) OVER w AS lw, lag(pd) OVER w AS lpd
    FROM r WINDOW w AS (PARTITION BY user_id ORDER BY pd, daily_id)
  ), g AS (
    SELECT l.*, sum(CASE WHEN won AND NOT coalesce(lw AND lpd = pd - 1, false) THEN 1 ELSE 0 END)
                  OVER (PARTITION BY user_id ORDER BY pd, daily_id) AS run
    FROM l
  ), s AS (
    SELECT g.*,
           CASE WHEN won THEN row_number() OVER (PARTITION BY user_id, run ORDER BY pd, daily_id) ELSE 0 END AS streak,
           row_number() OVER (PARTITION BY user_id ORDER BY pd DESC, daily_id DESC) AS rn_last
    FROM g
  ), calc AS (
    SELECT user_id,
           max(streak) AS max_streak,
           max(streak) FILTER (WHERE rn_last = 1) AS current_streak,
           count(*) AS total_games,
           count(*) FILTER (WHERE won) AS total_wins,
           coalesce(sum(gc) FILTER (WHERE won), 0) AS win_guesses,
           max(pd) AS last_played_on
    FROM s GROUP BY user_id
  ), up AS (
    INSERT INTO public.player_streaks AS p
      (user_id, mode, difficulty, image_mode, current_streak, max_streak, total_games, total_wins,
       guess_distribution, last_played_on, imported_max_streak, leaderboard_eligible, win_guesses)
    SELECT user_id, 'classic', 'daily', '', current_streak, max_streak, total_games, total_wins,
           '{}'::jsonb, last_played_on, 0, true, win_guesses
    FROM calc
    ON CONFLICT (user_id, mode, difficulty, image_mode) DO UPDATE SET
      current_streak = EXCLUDED.current_streak,
      max_streak = greatest(p.imported_max_streak, EXCLUDED.max_streak),
      total_games = EXCLUDED.total_games,
      total_wins = EXCLUDED.total_wins,
      win_guesses = EXCLUDED.win_guesses,
      last_played_on = EXCLUDED.last_played_on,
      updated_at = now()
    WHERE (p.current_streak, p.max_streak, p.total_games, p.total_wins, p.last_played_on, p.win_guesses)
          IS DISTINCT FROM
          (EXCLUDED.current_streak, greatest(p.imported_max_streak, EXCLUDED.max_streak), EXCLUDED.total_games,
           EXCLUDED.total_wins, EXCLUDED.last_played_on, EXCLUDED.win_guesses)
    RETURNING 1
  )
  SELECT count(*) INTO n_classic FROM up;

  RAISE NOTICE 'daily streak rows changed: %, classic daily streak rows changed: %', n_daily, n_classic;
END $$;
