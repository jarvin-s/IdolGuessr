import { rpc } from '@/lib/duels/api'
import type { RankedLeaderboardMe, RankedLeaderboardRow } from '@/lib/ranked/types'

export function getRankedLeaderboard(limit = 50, offset = 0) {
    return rpc<{ rows: RankedLeaderboardRow[]; me: RankedLeaderboardMe | null }>(
        'get_ranked_leaderboard',
        { p_limit: limit, p_offset: offset }
    )
}
