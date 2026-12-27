import { supabase } from '@/lib/supabase'
import type { StreakRow } from '@/lib/player'
import type { PlayerAward } from '@/lib/duels/types'
import { parsePlayerAwards } from '@/lib/playerAwards'
import type { RankedStats } from '@/lib/ranked/types'

const USER_ID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PublicDuelStats = {
    wins: number
    losses: number
    matches: number
    win_rate: number
}

export type PublicPartyStats = {
    wins: number
    losses: number
    games: number
    win_rate: number
}

export type PublicProfile = {
    id: string
    nickname: string
    avatar_url: string | null
    created_at: string
    badges: PlayerAward[]
    streaks: StreakRow[]
    ranked: RankedStats
    duels: PublicDuelStats
    party: PublicPartyStats
}

const cache = new Map<string, PublicProfile | null>()
const inflight = new Map<string, Promise<PublicProfile | null>>()

export function isUserId(value: string | null | undefined): value is string {
    return typeof value === 'string' && USER_ID_RE.test(value)
}

function asNumber(value: unknown, fallback = 0) {
    const next = Number(value)
    return Number.isFinite(next) ? next : fallback
}

function parseStreaks(value: unknown): StreakRow[] {
    if (!Array.isArray(value)) return []
    return value.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const row = item as Record<string, unknown>
        if (typeof row.mode !== 'string') return []
        return [
            {
                mode: row.mode,
                difficulty: typeof row.difficulty === 'string' ? row.difficulty : '',
                image_mode:
                    typeof row.image_mode === 'string' ? row.image_mode : '',
                current_streak: asNumber(row.current_streak),
                max_streak: asNumber(row.max_streak),
                total_games: asNumber(row.total_games),
                total_wins: asNumber(row.total_wins),
                win_guesses: asNumber(row.win_guesses),
                guess_distribution:
                    row.guess_distribution &&
                    typeof row.guess_distribution === 'object'
                        ? (row.guess_distribution as Record<string, number>)
                        : {},
                last_played_on:
                    typeof row.last_played_on === 'string'
                        ? row.last_played_on
                        : null,
                imported_max_streak: asNumber(row.imported_max_streak),
                leaderboard_eligible: Boolean(row.leaderboard_eligible),
            },
        ]
    })
}

function parseRanked(value: unknown): RankedStats {
    const row =
        value && typeof value === 'object'
            ? (value as Record<string, unknown>)
            : {}
    const rating = row.rating == null ? null : asNumber(row.rating, NaN)
    return {
        rating: rating != null && Number.isFinite(rating) ? rating : null,
        wins: asNumber(row.wins),
        losses: asNumber(row.losses),
        games_played: asNumber(row.games_played),
    }
}

function parseProfile(value: unknown): PublicProfile | null {
    if (!value || typeof value !== 'object') return null
    const row = value as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.nickname !== 'string') {
        return null
    }
    const duels =
        row.duels && typeof row.duels === 'object'
            ? (row.duels as Record<string, unknown>)
            : {}
    const party =
        row.party && typeof row.party === 'object'
            ? (row.party as Record<string, unknown>)
            : {}
    return {
        id: row.id,
        nickname: row.nickname,
        avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
        created_at: typeof row.created_at === 'string' ? row.created_at : '',
        badges: parsePlayerAwards(row.badges),
        streaks: parseStreaks(row.streaks),
        ranked: parseRanked(row.ranked),
        duels: {
            wins: asNumber(duels.wins),
            losses: asNumber(duels.losses),
            matches: asNumber(duels.matches),
            win_rate: asNumber(duels.win_rate),
        },
        party: {
            wins: asNumber(party.wins),
            losses: asNumber(party.losses),
            games: asNumber(party.games),
            win_rate: asNumber(party.win_rate),
        },
    }
}

export function peekPublicProfile(userId: string): PublicProfile | null | undefined {
    return cache.get(userId)
}

export async function fetchPublicProfile(
    userId: string
): Promise<PublicProfile | null> {
    if (!isUserId(userId)) return null
    if (cache.has(userId)) return cache.get(userId) ?? null
    const pending = inflight.get(userId)
    if (pending) return pending

    const request = Promise.resolve(
        supabase.rpc('get_public_profile', { p_user_id: userId })
    )
        .then(({ data, error }) => {
            if (error) throw error
            const profile = parseProfile(data)
            cache.set(userId, profile)
            return profile
        })
        .finally(() => {
            inflight.delete(userId)
        })

    inflight.set(userId, request)
    return request
}
