import { RANKED_PLACEMENT_GAMES } from '@/lib/duels/constants'

export function formatDelta(delta: number): string {
    if (delta > 0) return `+${delta}`
    if (delta < 0) return `−${Math.abs(delta)}`
    return '0'
}

export function formatWinRate(wins: number, losses: number): string {
    const games = wins + losses
    if (games <= 0) return '0%'
    return `${Math.round((wins / games) * 100)}%`
}

export function placementLabel(gamesPlayed: number): string {
    return `Placement ${gamesPlayed}/${RANKED_PLACEMENT_GAMES}`
}
