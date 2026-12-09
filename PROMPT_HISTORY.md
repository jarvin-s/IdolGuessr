# Prompt history

## 2026-12-09 — Duel reconnect when a match is already in progress

Fix a multiplayer (Duels/Party) bug in IdolGuessr (Next.js + Supabase), add a Reconnect button, and open a PR targeting the `production` branch.

What happened (from production logs on Dec 9, 2026; verify in the code yourself):

- Lobby GMZ4JD played 5 matches. At 23:15:57 the host called start_duel_lobby, and the server broadcast `match_started` on the realtime channel `duel-lobby:<id>`. One player's iPhone opened a new realtime websocket at 23:15:59 and called get_duel_lobby twice, but never called get_duel_state or mark_duel_ready. They sat on "Waiting for the host" for the whole match with 0 guesses. Two other players whose sockets had just reconnected had the same problem.
- Two of those players then refreshed or reopened `/party/[code]` during the match. That page calls join_duel_lobby (via /api/party/join) on load, and it returned 400 `lobby_not_found` ("No open lobby uses that code."), so they could never get back in.

Hypotheses from the log analysis (non-binding):

1. In src/hooks/useDuelLobby.ts, the initial load checks `snapshot.status === 'in_match'` and redirects to the match. The reconnect path seems to just do `getDuelLobby(code).then(setLobby)` without that check, and the start broadcast fires only once, so anyone disconnected at that moment (for example a phone asleep or backgrounded) misses it.
2. The join_duel_lobby SQL function raises `lobby_not_found` whenever `status <> 'open'`, and that check runs before the "already a member" check, so existing members are rejected during a match. get_duel_lobby already works for members during a match, and get_duel_state accepts anyone in duel_match_players.

Goals:

- A player who was in the lobby and misses the start (reconnect, tab or phone wake via visibilitychange or focus, refresh, or reopening the lobby link) ends up in the running match automatically when possible.
- Add a visible Reconnect button for players trying to get back into a game. For example, when a lobby they belong to is in a match, or when a join fails because a match is in progress, show a clear message like "A match is in progress" with a Reconnect button that takes them into the running match (/duels/match/<match_id> or the equivalent route). It should also re-sync state if the realtime connection dropped. Use judgement on the best placement (lobby screen, error state on /party/[code], match page) and keep it consistent with the existing UI style.
- Non-members trying to join during a match should still get a sensible error, not the Reconnect option.
- Database change: put any SQL changes in a new migration file `database/005_fix_duel_lobby_reconnect.sql`. Base it on the current production definition of the function. Don't drop other behaviour. It must be safe to run once (CREATE OR REPLACE, same signature and grants). Do not run it against any database. If the client fix can be done without a DB change, still prefer making the server correct for members.
- Don't commit unrelated changes (avoid churning package-lock.json).

Done when: lint and build pass, the PR describes the root cause and the fix, lists the SQL file to run after merge, and includes screenshots of the Reconnect UI if it can be rendered.
