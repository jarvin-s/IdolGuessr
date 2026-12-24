import type { MusicGame } from '@/lib/music'

const GROUP_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-groups',
    song: 'song-groups',
}

const SONG_GROUP_TYPE_KEY = 'song-group-type'
const SONG_GENS_KEY = 'song-gens'
const SONG_GROUP_TYPES = ['both', 'boy-group', 'girl-group'] as const
const SONG_GEN_VALUES = [2, 3, 4, 5]

export type SongGroupType = (typeof SONG_GROUP_TYPES)[number]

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

export function loadSongGroupType(): SongGroupType {
    if (typeof window === 'undefined') return 'both'
    const saved = localStorage.getItem(SONG_GROUP_TYPE_KEY)
    return SONG_GROUP_TYPES.includes(saved as SongGroupType)
        ? (saved as SongGroupType)
        : 'both'
}

export function saveSongGroupType(group: SongGroupType): void {
    if (typeof window === 'undefined') return
    if (group === 'both') {
        localStorage.removeItem(SONG_GROUP_TYPE_KEY)
        return
    }
    localStorage.setItem(SONG_GROUP_TYPE_KEY, group)
}

export function loadSongGens(): number[] {
    if (typeof window === 'undefined') return [...SONG_GEN_VALUES]
    try {
        const parsed = JSON.parse(localStorage.getItem(SONG_GENS_KEY) ?? '[]')
        if (!Array.isArray(parsed)) return [...SONG_GEN_VALUES]
        const gens = [
            ...new Set(
                parsed.filter(
                    (gen): gen is number =>
                        typeof gen === 'number' && SONG_GEN_VALUES.includes(gen)
                )
            ),
        ].sort((left, right) => left - right)
        return gens.length > 0 ? gens : [...SONG_GEN_VALUES]
    } catch {
        return [...SONG_GEN_VALUES]
    }
}

export function saveSongGens(gens: number[]): void {
    if (typeof window === 'undefined') return
    const next = [
        ...new Set(gens.filter((gen) => SONG_GEN_VALUES.includes(gen))),
    ].sort((left, right) => left - right)
    if (next.length === 0 || next.length === SONG_GEN_VALUES.length) {
        localStorage.removeItem(SONG_GENS_KEY)
        return
    }
    localStorage.setItem(SONG_GENS_KEY, JSON.stringify(next))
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
