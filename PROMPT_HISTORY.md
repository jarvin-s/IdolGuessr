# Prompt History

## 2026-12-25 — Rename Song mode to Encore

Inside the "testing" branch in IdolGuessr and in the test database, update "Song" to be "Encore", meaning this is the game mode name. So everywhere in the code, the database, in the frontend, etc change it to "Encore"

## 2026-12-26 — Stage Chart leaderboard redesign

Add this design to the testing branch in IdolGuessr.

Make sure you are up-to-date with the branch, as I just pushed a commit.

## 2026-12-27 — Party mode Top 100 popular songs

Add an option in party mode to select only these songs (the most popular kpop songs right now)

## 2026-12-27 — Top 100 popular songs chart page

Please pull the latest `cursor/party-top100-popular-641e` first (commit `31f46e2` is already pushed on that branch), then add the following to PR #126:

1. Add a dedicated page on the app (matching IdolGuessr's existing design system and layout, e.g. `/encore/top-100` or `/top-100` — pick whatever route fits the app's existing routing conventions best) where users can view the current Top 100 popular K-pop songs in ranked order (1 to 100, showing song title and artist/group, plus album art or search/filter if it fits cleanly without clutter).
2. Add a clean link to this page right next to the **Top 100 popular songs** checkbox in Party mode (e.g., "View list" / "See Top 100" opening cleanly without losing lobby state — e.g. `target="_blank" rel="noopener noreferrer"` or whatever works best so hosts don't lose their in-progress lobby form).
3. Update `database/014_party_encore_popular.sql` (and `get_encore_catalog()` or a lightweight public read) so the ranked order (`1..100`, e.g. an `encore_popular_rank smallint` column alongside `in_encore_popular`, seeded from the attached `top100_kpop_2026-12-27.csv`) is stored in Supabase and drives the page dynamically whenever the Top 100 list is refreshed later.
4. Apply/verify the updated migration on `idol-guessr-test` only (never touch production Supabase), verify the new page and link in the browser on desktop and mobile (with screenshots), run typecheck/lint/build/tests, and push to `cursor/party-top100-popular-641e`.

## 2026-12-31 — Resume saved games across devices

Have Visual and Hangul show a short loading state and wait for the session and saved game, the way Classic does (playerReady). Only show the picker if there really is no game to resume.

Reload the saved game whenever someone opens a game page or comes back to the tab, in every mode.

Store each game's filters, including hand-picked Visual groups, in its saved game on the server, and use those on any device.

Give Encore a resume option that brings back the current song, stage and guesses instead of starting a new song.

Implement this

## 2027-01-01 — Test deployment database switch

On the test deployment at j390jefj890wef.vercel.app only, add a visible button that lets Jarvin switch the whole site between the PRODUCTION Supabase project and the TEST project. The switch must stay off on idolguessr.fun and every other host, persist the choice, keep auth sessions from clashing, follow the image host when possible, and keep service-role keys server-side.
