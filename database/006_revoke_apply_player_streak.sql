-- Lock down the internal streak writer.
--
-- public.apply_player_streak is SECURITY DEFINER and was executable by
-- PUBLIC, anon, and authenticated. Anyone could pass another user's id and
-- change that player's streak, games, wins, guess distribution, play date,
-- and leaderboard_eligible flag.
--
-- Legitimate callers stay SECURITY DEFINER and owned by postgres, so they
-- keep execute as the function owner:
--   submit_daily_guess, submit_round_guess, submit_classic_guess,
--   give_up_classic, focus_issued_idol, bind_or_issue_round.
-- The frontend does not call apply_player_streak.
--
-- Other public functions that write player_streaks were reviewed and left
-- callable, because they are player APIs and only touch auth.uid():
--   import_legacy_progress, merge_guest_into.
-- with_issued_idol does not write a table. It is an internal helper, so
-- execute is revoked here as well. 007 replaces its body.
-- issued_idols only reads public idol rows and is left callable.
--
-- Safe to re-run.

revoke execute on function public.apply_player_streak(uuid, text, text, text, boolean, integer, date)
  from public, anon, authenticated;

revoke execute on function public.with_issued_idol(jsonb, integer)
  from public, anon, authenticated;
