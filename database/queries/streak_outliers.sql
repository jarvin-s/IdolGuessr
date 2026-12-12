-- Read-only review of infinite and Hangul streak boards.
-- Does not update streaks, eligibility, or any other leaderboard data.
-- Safe to run more than once. Do not apply this file as a migration.
--
-- Infinite and Hangul do not store one row per win, so wins cannot be
-- grouped by calendar day after the fact. The flags column marks:
--   * 100% wins across 500 or more games
--   * more than 500 wins whose streak row was last updated on the account's
--     signup day in Europe/Amsterdam (the only day those totals can be tied to)
--   * a current streak over 500
--   * an ended tracked run over 500, with the day that run was logged

with ranked as (
  select
    s.user_id,
    s.mode,
    s.difficulty,
    s.image_mode,
    p.nickname,
    s.current_streak,
    s.max_streak,
    s.total_wins as wins,
    s.total_games as games,
    case
      when s.total_games > 0 then round(100.0 * s.total_wins / s.total_games, 1)
      else 0
    end as win_percent,
    case
      when p.created_at is null then null
      else (timezone('Europe/Amsterdam', now()))::date
        - (timezone('Europe/Amsterdam', p.created_at))::date
    end as account_age_days,
    p.created_at as account_created_at,
    s.updated_at as streak_updated_at,
    s.leaderboard_eligible,
    row_number() over (
      partition by s.mode, s.difficulty, s.image_mode
      order by s.max_streak desc, s.total_wins desc, s.updated_at asc
    ) as rank
  from public.player_streaks s
  left join public.profiles p on p.id = s.user_id
  where s.mode in ('infinite', 'hangul')
),
top_rows as (
  select *
  from ranked
  where rank <= 20
)
select
  top_rows.mode,
  top_rows.difficulty,
  top_rows.image_mode,
  top_rows.rank,
  top_rows.user_id,
  top_rows.nickname,
  top_rows.wins,
  top_rows.games,
  top_rows.win_percent,
  top_rows.current_streak,
  top_rows.max_streak,
  top_rows.account_age_days,
  top_rows.account_created_at,
  top_rows.streak_updated_at,
  top_rows.leaderboard_eligible,
  nullif(concat_ws(
    '; ',
    case
      when top_rows.games >= 500 and top_rows.wins = top_rows.games then '100% over 500 rounds'
    end,
    case
      when top_rows.wins > 500
        and top_rows.account_created_at is not null
        and (timezone('Europe/Amsterdam', top_rows.streak_updated_at))::date
          = (timezone('Europe/Amsterdam', top_rows.account_created_at))::date
      then '500+ wins on the signup day'
    end,
    case
      when top_rows.current_streak > 500 then 'current streak over 500'
    end,
    case
      when ended.max_streak > 500 then
        'ended run over 500 on '
        || to_char(timezone('Europe/Amsterdam', ended.ended_on), 'YYYY-MM-DD')
    end
  ), '') as flags
from top_rows
left join lateral (
  select max(runs.streak) as max_streak, max(runs.created_at) as ended_on
  from (
    select t.streak, t.created_at
    from public.unlimited_game_tracking t
    where top_rows.mode = 'infinite'
      and t.user_id = top_rows.user_id
      and t.difficulty = top_rows.difficulty
      and t.mode = top_rows.image_mode
    union all
    select t.streak, t.created_at
    from public.hangul_game_tracking t
    where top_rows.mode = 'hangul'
      and t.user_id = top_rows.user_id
  ) runs
) ended on true
order by top_rows.mode, top_rows.difficulty, top_rows.image_mode, top_rows.rank;
