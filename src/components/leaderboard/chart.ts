import type { PlayerAward } from '@/lib/duels/types'

export type ChartRow = {
    rank: number
    user_id?: string | null
    nickname: string
    avatar_url: string | null
    badges: PlayerAward[]
    is_me: boolean
    metric: string
    metricValue: number
    detail: string
    rating?: number
}

export type ChartCopy = {
    subtitle: string
    unit: string
    metricHead: string
    detailHead: string
    empty: string
}

const SWATCHES = [
    '#3f3f46',
    '#52525b',
    '#be185d',
    '#27272a',
    '#9d174d',
] as const

export function padRank(rank: number): string {
    return rank < 10 ? `0${rank}` : String(rank)
}

export function initialOf(name: string): string {
    const trimmed = name.trim()
    return (trimmed.slice(0, 1) || '?').toUpperCase()
}

export function swatchFor(name: string): string {
    let hash = 0
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) >>> 0
    }
    return SWATCHES[hash % SWATCHES.length]
}

export function matchesQuery(row: ChartRow, query: string): boolean {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
        row.nickname.toLowerCase().includes(q) ||
        padRank(row.rank).includes(q) ||
        String(row.rank) === q
    )
}

export function gapLine(options: {
    meRank: number
    meValue: number
    ahead: ChartRow | null
    unit: string
}): string {
    const { meRank, meValue, ahead, unit } = options
    if (meRank === 1) return 'You hold the top of this chart.'
    if (!ahead) return `You are #${padRank(meRank)} on this chart.`
    const gap = ahead.metricValue - meValue
    const noun =
        unit === 'STREAK'
            ? gap === 1
                ? 'streak'
                : 'streaks'
            : unit === 'RATING'
              ? 'rating'
              : 'win-rate points'
    if (gap <= 0) return `Tied with #${padRank(ahead.rank)} ${ahead.nickname}.`
    return `${gap} ${noun} behind #${padRank(ahead.rank)} ${ahead.nickname}.`
}
