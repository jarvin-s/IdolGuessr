import type { MusicGame } from '@/lib/music'

const GROUP_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-groups',
    song: 'song-groups',
}

const DAILY_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-daily-completion',
    song: 'song-daily',
}

export interface UnshuffledDailyCompletion {
    dailyId: number
    seconds: number
    checks: number
}

export function loadGroups(game: MusicGame): string[] {
    if (typeof window === 'undefined') return []
    try {
        const parsed = JSON.parse(localStorage.getItem(GROUP_KEYS[game]) ?? '[]')
        return Array.isArray(parsed)
            ? parsed.filter((name): name is string => typeof name === 'string')
            : []
    } catch {
        return []
    }
}

export function saveGroups(game: MusicGame, groups: string[]): void {
    if (typeof window === 'undefined') return
    if (groups.length === 0) {
        localStorage.removeItem(GROUP_KEYS[game])
        return
    }
    localStorage.setItem(GROUP_KEYS[game], JSON.stringify(groups))
}

export function loadDailyCompletion<T extends { dailyId: number }>(
    game: MusicGame,
    dailyId: number
): T | null {
    if (typeof window === 'undefined') return null
    try {
        const parsed = JSON.parse(
            localStorage.getItem(DAILY_KEYS[game]) ?? 'null'
        ) as Partial<T> | null
        if (!parsed || parsed.dailyId !== dailyId) return null
        return parsed as T
    } catch {
        return null
    }
}

export function saveDailyCompletion<T extends { dailyId: number }>(
    game: MusicGame,
    completion: T
): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(DAILY_KEYS[game], JSON.stringify(completion))
}

export function loadUnshuffledGroups(): string[] {
    return loadGroups('unshuffled')
}

export function saveUnshuffledGroups(groups: string[]): void {
    saveGroups('unshuffled', groups)
}

export function loadUnshuffledDailyCompletion(
    dailyId: number
): UnshuffledDailyCompletion | null {
    const parsed = loadDailyCompletion<UnshuffledDailyCompletion>(
        'unshuffled',
        dailyId
    )
    if (
        !parsed ||
        typeof parsed.seconds !== 'number' ||
        typeof parsed.checks !== 'number'
    ) {
        return null
    }
    return parsed
}

export function saveUnshuffledDailyCompletion(
    completion: UnshuffledDailyCompletion
): void {
    saveDailyCompletion('unshuffled', completion)
}
