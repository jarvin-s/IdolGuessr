import type { ClassicGroup } from '@/lib/classic'
import { DEFAULT_INFINITE_GEN_FILTER, isValidInfiniteGenFilter } from '@/utils/genFilter'

const KEY = 'classic-infinite-settings'
const MAX_GUESSES = [4, 6, 8, 10] as const

export type ClassicInfiniteSettings = {
    group: ClassicGroup
    gens: number[]
    maxGuesses: number | null
    saved: boolean
}

export function classicMaxGuesses(value: unknown): number | null {
    const parsed = typeof value === 'number' ? value : Number(value)
    return (MAX_GUESSES as readonly number[]).includes(parsed) ? parsed : null
}

function isGroup(value: unknown): value is ClassicGroup {
    return value === 'boy-group' || value === 'girl-group' || value === 'both'
}

export function defaultClassicInfiniteSettings(): ClassicInfiniteSettings {
    return {
        group: 'both',
        gens: [...DEFAULT_INFINITE_GEN_FILTER],
        maxGuesses: null,
        saved: false,
    }
}

export function loadClassicInfiniteSettings(): ClassicInfiniteSettings {
    const fallback = defaultClassicInfiniteSettings()
    if (typeof window === 'undefined') return fallback
    try {
        const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '') as Partial<ClassicInfiniteSettings>
        return {
            group: isGroup(raw.group) ? raw.group : fallback.group,
            gens: isValidInfiniteGenFilter(raw.gens) ? [...raw.gens].sort((left, right) => left - right) : fallback.gens,
            maxGuesses: classicMaxGuesses(raw.maxGuesses),
            saved: raw.saved === true,
        }
    } catch {
        return fallback
    }
}

export function saveClassicInfiniteSettings(settings: ClassicInfiniteSettings) {
    const next: ClassicInfiniteSettings = {
        group: isGroup(settings.group) ? settings.group : 'both',
        gens: isValidInfiniteGenFilter(settings.gens) ? [...settings.gens].sort((left, right) => left - right) : [...DEFAULT_INFINITE_GEN_FILTER],
        maxGuesses: classicMaxGuesses(settings.maxGuesses),
        saved: settings.saved === true,
    }
    window.localStorage.setItem(KEY, JSON.stringify(next))
    return next
}
