# Daily Streaks Bug Fix Migration

## Overview
This migration fixes two critical bugs in the daily streaks system:

### Bug A: Incorrect Date Stamping
When a player finishes yesterday's daily after midnight Amsterdam time (e.g., from a tab left open), the streak is stamped with today's date instead of the daily's actual play_date. This incorrectly resets the streak, and then the player's real game for today hits the "already played" check and is ignored.

**Example**: User won dailies 12-03 through 12-05, finished the 12-06 daily on 12-07 at 00:01:32, and played the 12-07 daily at 14:53. Result: streak shows 2 instead of 6.

### Bug B: Streaks Don't Decay
Current streaks never decay when players skip days because they only reset on the next play. This means profiles show stale streaks that should have expired.

**Desired behavior**: When a streak is read (e.g., `get_my_overview`, or `getDailyStats` in player.ts), show `current_streak` as 0 if `last_played_on < today - 1` (Amsterdam time).

## Migration Order

Apply in this order:
1. **001_fix_daily_streaks.sql** - Function updates (this PR)
2. **002_repair_daily_streaks.sql** - Data repair (this PR, run at low traffic)
3. **003 and 004 from PR #106** (if applicable)

**Important**: PR #106's migration 004 depends on the `apply_streak_decay` function from 001, so apply 001 before 004.

## Files

### 001_fix_daily_streaks.sql
Core migration that updates the database functions to fix both bugs:

1. **`apply_player_streak`**: Now accepts an optional `p_play_date` parameter
   - Uses the daily's actual play_date instead of always using `amsterdam_today()`
   - Prevents duplicate plays on the same date with `last_played_on >= v_today` check
   - Maintains backward compatibility with existing calls (defaults to current date)
   - **Drops the old 6-arg overload** to prevent function ambiguity (infinite/hangul modes still work via default parameter)

2. **`submit_daily_guess`**: Extracts and passes the daily's play_date to `apply_player_streak`
   - Ensures streaks are stamped with the correct date even for stale dailies

3. **`submit_classic_guess`**: Passes play_date for classic daily mode
   - Only for `p_difficulty = 'daily'`
   - Fetches play_date from `classic_dailies` table

4. **`give_up_classic`**: Passes play_date for classic daily mode
   - Mirrors the fix in `submit_classic_guess`

5. **`apply_streak_decay`**: Helper function to calculate decayed streaks
   - Returns 0 if `last_played_on < today - 1` for daily modes
   - Non-daily modes always return current streak unchanged

6. **`get_my_overview`**: Updated to apply streak decay when reading
   - Shows decayed streaks without modifying stored values
   - Affects all client-side displays

### 002_repair_daily_streaks.sql
Idempotent set-based repair script that rebuilds `player_streaks` from actual game results:

1. **Performance Characteristics**:
   - Single-pass set-based query (no per-user loops)
   - Only writes rows whose values actually change
   - Skips NULL user_ids (classic_results FK is ON DELETE SET NULL)
   - Emits 2 notices instead of ~100k
   - Row locks only on changed player_streaks rows (no table locks)

2. **Daily Mode Repair**:
   - Processes all users' `daily_results` in chronological order by play_date
   - Recalculates `current_streak`, `max_streak`, `total_games`, `total_wins`, and `guess_distribution`
   - Updates or inserts corrected `player_streaks` rows
   - Preserves `imported_max_streak` values

3. **Classic Daily Mode Repair**:
   - Similar process for `classic_results` where `mode = 'daily'`
   - Recalculates `current_streak`, `max_streak`, `total_games`, `total_wins`, and `win_guesses`
   - Handles `gave_up` status correctly

## How to Apply

### Prerequisites
- Database backup (strongly recommended)
- Supabase CLI or direct database access
- Write access to the production database

### Step 1: Apply the Migration
```bash
# Using Supabase CLI
supabase db execute -f migrations/001_fix_daily_streaks.sql

# Or via psql
psql <connection-string> -f migrations/001_fix_daily_streaks.sql
```

### Step 2: Apply the Repair Script (Recommended at Low Traffic)
```bash
# Using Supabase CLI
supabase db execute -f database/002_repair_daily_streaks.sql

# Or via psql
psql <connection-string> -f database/002_repair_daily_streaks.sql
```

The repair script:
- Is **idempotent** (safe to run multiple times)
- Uses set-based queries (single pass, no loops)
- Only writes rows whose values change (second run updates 0 rows)
- **Recommended to run during low traffic** (though it only locks rows that change)
- Provides summary notices (2 total, not per-user)

### Step 3: Verify
Check a few affected users to confirm their streaks are correct:

```sql
-- Check a specific user's streak
SELECT 
  ps.mode,
  ps.difficulty,
  ps.current_streak,
  ps.max_streak,
  ps.total_games,
  ps.last_played_on,
  public.apply_streak_decay(ps.current_streak, ps.last_played_on, ps.mode, ps.difficulty) as decayed_streak
FROM public.player_streaks ps
WHERE ps.user_id = '<user-id>'
  AND ps.mode IN ('daily', 'classic');

-- Compare with their actual daily results
SELECT 
  d.id as daily_id,
  (d.play_date at time zone 'Europe/Amsterdam')::date as play_date,
  dr.status,
  dr.guess_count
FROM public.daily_results dr
JOIN public.dailies d ON d.id = dr.daily_id
WHERE dr.user_id = '<user-id>'
  AND dr.status IN ('won', 'lost')
ORDER BY (d.play_date at time zone 'Europe/Amsterdam')::date;
```

## Testing in Dev

The migration was designed for the production database but can be tested in dev:

1. Apply `database/001_fix_daily_streaks.sql` to dev database
2. Test with a few daily submissions (verify 6-arg calls work via default parameter)
3. Apply `database/002_repair_daily_streaks.sql` to dev database
4. Verify results with the queries above
5. Run `002_repair_daily_streaks.sql` again to confirm 0 rows change (idempotency)

## Rollback

If needed, rollback by restoring the previous function definitions from the database backup. The repair script changes are stored in `player_streaks` rows, so a full rollback requires restoring the entire `player_streaks` table.

## Notes

- **Imported legacy streaks** (`imported_max_streak`) remain off the leaderboard and are preserved by the repair script
- The repair script uses `greatest(player_streaks.imported_max_streak, EXCLUDED.max_streak)` to ensure imported max streaks are never lowered
- **Classic infinite** mode is unaffected (uses different logic, no play_date)
- The fix is **backward compatible**: old calls to `apply_player_streak` without `p_play_date` work as before
- Streak decay (Bug B fix) is **display-only**: stored values remain unchanged until the next game

## Affected Functions

- `apply_player_streak` - Core streak calculation
- `submit_daily_guess` - Daily mode submissions
- `submit_classic_guess` - Classic daily mode submissions
- `give_up_classic` - Classic daily mode give-up
- `apply_streak_decay` - New helper for decay calculation
- `get_my_overview` - Profile/streak data retrieval

## Questions?

For questions or issues, contact the development team or file an issue in the repository.
