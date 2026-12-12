-- One-off rebuild of the two match boards from finished matches.
-- Run this after 008. Safe to run again: both tables are replaced from
-- match history, so rows are not added twice.
--
-- duel_stats keeps finished matchmaking matches only (source = 'queue'),
-- including ranked queue matches.
-- party_stats is filled from finished lobby matches (source = 'lobby').
-- Abandoned matches are left out. Each player on the winning team counts as
-- one win, and each player on the losing team counts as one loss, including
-- players who left. That is the same per-player rule _duel_finish uses.
--
-- This rewrites duel_stats and party_stats. It does not change streak boards.

delete from public.duel_stats;

insert into public.duel_stats (user_id, wins, losses)
select
  p.user_id,
  (count(*) filter (where p.team = m.winner_team))::integer,
  (count(*) filter (where p.team <> m.winner_team))::integer
from public.duel_match_players p
join public.duel_matches m on m.id = p.match_id
where m.status = 'finished'
  and m.source = 'queue'
  and m.winner_team in (1, 2)
group by p.user_id;

delete from public.party_stats;

insert into public.party_stats (user_id, wins, losses)
select
  p.user_id,
  (count(*) filter (where p.team = m.winner_team))::integer,
  (count(*) filter (where p.team <> m.winner_team))::integer
from public.duel_match_players p
join public.duel_matches m on m.id = p.match_id
where m.status = 'finished'
  and m.source = 'lobby'
  and m.winner_team in (1, 2)
group by p.user_id;
