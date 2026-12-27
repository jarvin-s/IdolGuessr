import type { PlayerAward } from '@/lib/duels/types'

export interface RankedStats {
    rating: number | null
    wins: number
    losses: number
    games_played: number
}

export interface RankedResult {
    delta: number
    games_played: number
    rating: number | null
}

export interface RankedLeaderboardRow {
    position: number
    user_id?: string | null
    nickname: string | null
    avatar_url: string | null
    badges?: PlayerAward[]
    rating: number
    wins: number
    losses: number
    is_me: boolean
}

export interface RankedLeaderboardMe {
    nickname: string | null
    avatar_url: string | null
    rating: number | null
    wins: number
    losses: number
    games_played: number
    position: number | null
    win_rate: number
}

export function parseRankedMap(value: unknown): Record<string, RankedResult> | null {
    if (!value || typeof value !== 'object') return null
    const ranked: Record<string, RankedResult> = {}
    for (const [userId, raw] of Object.entries(value as Record<string, unknown>)) {
        if (!raw || typeof raw !== 'object') continue
        const row = raw as Record<string, unknown>
        const delta = Number(row.delta)
        const gamesPlayed = Number(row.games_played)
        if (!Number.isFinite(delta) || !Number.isFinite(gamesPlayed)) continue
        const ratingValue = row.rating == null ? null : Number(row.rating)
        ranked[userId] = {
            delta,
            games_played: gamesPlayed,
            rating: ratingValue != null && Number.isFinite(ratingValue) ? ratingValue : null,
        }
    }
    return Object.keys(ranked).length > 0 ? ranked : null
}
