import type { MusicGame } from '@/lib/music'

const GROUP_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-groups',
    encore: 'encore-groups',
}

const LEGACY_GROUP_KEYS: Partial<Record<MusicGame, string>> = {
    encore: 'song-groups',
}

const ENCORE_GROUP_TYPE_KEY = 'encore-group-type'
const ENCORE_GENS_KEY = 'encore-gens'
const ENCORE_GROUP_TYPES = ['both', 'boy-group', 'girl-group'] as const
const ENCORE_GEN_VALUES = [2, 3, 4, 5]

export type EncoreGroupType = (typeof ENCORE_GROUP_TYPES)[number]

const DAILY_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-daily-completion',
    encore: 'encore-daily',
}

const START_SEEN_KEYS: Record<MusicGame, string> = {
    unshuffled: 'unshuffled-start-seen',
    encore: 'encore-start-seen',
}

const LEGACY_DAILY_KEYS: Partial<Record<MusicGame, string>> = {
    encore: 'song-daily',
}

export interface UnshuffledDailyCompletion {
    dailyId: number
    seconds: number
    checks: number
}

function readStored(key: string, legacyKey?: string): string | null {
    const current = localStorage.getItem(key)
    if (current != null) return current
    if (!legacyKey) return null
    const legacy = localStorage.getItem(legacyKey)
    if (legacy == null) return null
    localStorage.setItem(key, legacy)
    localStorage.removeItem(legacyKey)
    return legacy
}

export function loadGroups(game: MusicGame): string[] {
    if (typeof window === 'undefined') return []
    try {
        const parsed = JSON.parse(
            readStored(GROUP_KEYS[game], LEGACY_GROUP_KEYS[game]) ?? '[]'
        )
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
        const legacy = LEGACY_GROUP_KEYS[game]
        if (legacy) localStorage.removeItem(legacy)
        return
    }
    localStorage.setItem(GROUP_KEYS[game], JSON.stringify(groups))
}

export function loadEncoreGroupType(): EncoreGroupType {
    if (typeof window === 'undefined') return 'both'
    const saved = readStored(ENCORE_GROUP_TYPE_KEY, 'song-group-type')
    return ENCORE_GROUP_TYPES.includes(saved as EncoreGroupType)
        ? (saved as EncoreGroupType)
        : 'both'
}

export function saveEncoreGroupType(group: EncoreGroupType): void {
    if (typeof window === 'undefined') return
    if (group === 'both') {
        localStorage.removeItem(ENCORE_GROUP_TYPE_KEY)
        return
    }
    localStorage.setItem(ENCORE_GROUP_TYPE_KEY, group)
}

export function loadEncoreGens(): number[] {
    if (typeof window === 'undefined') return [...ENCORE_GEN_VALUES]
    try {
        const parsed = JSON.parse(
            readStored(ENCORE_GENS_KEY, 'song-gens') ?? '[]'
        )
        if (!Array.isArray(parsed)) return [...ENCORE_GEN_VALUES]
        const gens = [
            ...new Set(
                parsed.filter(
                    (gen): gen is number =>
                        typeof gen === 'number' && ENCORE_GEN_VALUES.includes(gen)
                )
            ),
        ].sort((left, right) => left - right)
        return gens.length > 0 ? gens : [...ENCORE_GEN_VALUES]
    } catch {
        return [...ENCORE_GEN_VALUES]
    }
}

export function saveEncoreGens(gens: number[]): void {
    if (typeof window === 'undefined') return
    const next = [
        ...new Set(gens.filter((gen) => ENCORE_GEN_VALUES.includes(gen))),
    ].sort((left, right) => left - right)
    if (next.length === 0 || next.length === ENCORE_GEN_VALUES.length) {
        localStorage.removeItem(ENCORE_GENS_KEY)
        return
    }
    localStorage.setItem(ENCORE_GENS_KEY, JSON.stringify(next))
}

export function loadDailyCompletion<T extends { dailyId: number }>(
    game: MusicGame,
    dailyId: number
): T | null {
    if (typeof window === 'undefined') return null
    try {
        const parsed = JSON.parse(
            readStored(DAILY_KEYS[game], LEGACY_DAILY_KEYS[game]) ?? 'null'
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

export function loadMusicStartSeen(game: MusicGame): boolean {
    if (typeof window === 'undefined') return false
    return localStorage.getItem(START_SEEN_KEYS[game]) === '1'
}

export function saveMusicStartSeen(game: MusicGame): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(START_SEEN_KEYS[game], '1')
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
