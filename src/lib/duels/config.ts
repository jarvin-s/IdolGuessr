import { INFINITE_GEN_VALUES } from '@/utils/genFilter'
import { isImageMode, type ImageMode } from '@/utils/difficulty'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import type {
    DuelConfig,
    DuelEncorePool,
    DuelGameMode,
    DuelGroup,
    DuelMaxGuesses,
    DuelPressureSeconds,
    DuelRoundSeconds,
} from '@/lib/duels/types'

export const DUEL_CONFIG_KEY = 'idol-guessr-duel-config'
const DUEL_CONFIG_VERSION = 2

export const DUEL_MIN_PLAYERS = 2
export const DUEL_MAX_PLAYERS = 40
export const DUEL_ROUND_SECOND_OPTIONS = [20, 30, 45, 60] as const
export const DUEL_PRESSURE_SECOND_OPTIONS = [15, 30, 45, 60] as const
export const DUEL_GUESS_OPTIONS = [4, 6] as const
export const CLASSIC_GUESS_OPTIONS = [4, 6, 8, 10] as const
export const ENCORE_GUESS_OPTIONS = [5] as const

export const DEFAULT_DUEL_CONFIG: DuelConfig = {
    game_mode: 'visual',
    image_mode: 'pixelated',
    group: 'both',
    gens: [...INFINITE_GEN_VALUES],
    groups: [],
    encore_groups: [],
    encore_pool: 'all',
    max_players: DUEL_MAX_PLAYERS,
    round_seconds: 0,
    pressure_seconds: PRESSURE_SECONDS,
    max_guesses: 6,
}

function isGroup(value: unknown): value is DuelGroup {
    return value === 'boy-group' || value === 'girl-group' || value === 'both'
}

function isGameMode(value: unknown): value is DuelGameMode {
    return value === 'visual' || value === 'classic' || value === 'unshuffled' || value === 'encore'
}

function isEncorePool(value: unknown): value is DuelEncorePool {
    return value === 'all' || value === 'popular'
}

function normalizeGroupNames(value: unknown): string[] {
    if (!Array.isArray(value)) return []
    return [
        ...new Set(
            value
                .filter((name): name is string => typeof name === 'string')
                .map((name) => name.trim())
                .filter((name) => name.length > 0 && name.length <= 120)
        ),
    ].sort((a, b) => a.localeCompare(b))
}

function isRoundSeconds(value: unknown): value is DuelRoundSeconds {
    return value === 0 || (DUEL_ROUND_SECOND_OPTIONS as readonly number[]).includes(value as number)
}

function isPressureSeconds(value: unknown): value is DuelPressureSeconds {
    return (DUEL_PRESSURE_SECOND_OPTIONS as readonly number[]).includes(value as number)
}

export function pressureSecondsFor(config: Pick<DuelConfig, 'pressure_seconds'> | null | undefined): DuelPressureSeconds {
    return isPressureSeconds(config?.pressure_seconds) ? config.pressure_seconds : PRESSURE_SECONDS
}

export function guessOptionsFor(mode: DuelGameMode): readonly DuelMaxGuesses[] {
    if (mode === 'classic') return CLASSIC_GUESS_OPTIONS
    if (mode === 'encore') return ENCORE_GUESS_OPTIONS
    return DUEL_GUESS_OPTIONS
}

export function defaultMaxGuesses(mode: DuelGameMode): DuelMaxGuesses {
    if (mode === 'classic') return 6
    if (mode === 'encore') return 5
    return 4
}

function clampMaxGuesses(mode: DuelGameMode, value: unknown): DuelMaxGuesses {
    const options = guessOptionsFor(mode)
    return (options as readonly number[]).includes(value as number)
        ? (value as DuelMaxGuesses)
        : defaultMaxGuesses(mode)
}

function isMaxPlayers(value: unknown): value is number {
    return (
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= DUEL_MIN_PLAYERS &&
        value <= DUEL_MAX_PLAYERS
    )
}

export function normalizeDuelConfig(value: unknown): DuelConfig {
    const raw = (value ?? {}) as Omit<Partial<DuelConfig>, 'game_mode'> & {
        song_groups?: unknown
        game_mode?: unknown
    }
    const gameMode =
        raw.game_mode === 'song' ? 'encore' : raw.game_mode
    const encoreGroups = raw.encore_groups ?? raw.song_groups
    const allowed = INFINITE_GEN_VALUES as readonly number[]
    const gens = Array.isArray(raw.gens)
        ? [...new Set(raw.gens.filter((gen): gen is number => typeof gen === 'number' && allowed.includes(gen)))].sort(
              (a, b) => a - b
          )
        : []
    return {
        game_mode: isGameMode(gameMode) ? gameMode : 'visual',
        image_mode: isImageMode(raw.image_mode) ? raw.image_mode : 'pixelated',
        group: isGroup(raw.group) ? raw.group : 'both',
        gens: gens.length > 0 ? gens : [...INFINITE_GEN_VALUES],
        groups: normalizeGroupNames(raw.groups),
        encore_groups: normalizeGroupNames(encoreGroups),
        encore_pool:
            isGameMode(gameMode) && gameMode === 'encore' && isEncorePool(raw.encore_pool)
                ? raw.encore_pool
                : 'all',
        max_players: isMaxPlayers(raw.max_players) ? raw.max_players : DUEL_MAX_PLAYERS,
        round_seconds: isRoundSeconds(raw.round_seconds) ? raw.round_seconds : 0,
        pressure_seconds: isPressureSeconds(raw.pressure_seconds)
            ? raw.pressure_seconds
            : PRESSURE_SECONDS,
        max_guesses: clampMaxGuesses(
            isGameMode(gameMode) ? gameMode : 'visual',
            raw.max_guesses
        ),
    }
}

export function loadDuelConfig(): DuelConfig {
    if (typeof window === 'undefined') return DEFAULT_DUEL_CONFIG
    try {
        const saved = window.localStorage.getItem(DUEL_CONFIG_KEY)
        if (!saved) return DEFAULT_DUEL_CONFIG
        const parsed = JSON.parse(saved) as { version?: number }
        const config = normalizeDuelConfig(parsed)
        if (parsed.version === DUEL_CONFIG_VERSION) return config
        const next = { ...config, round_seconds: 0 as const }
        saveDuelConfig(next)
        return next
    } catch {
        return DEFAULT_DUEL_CONFIG
    }
}

export function saveDuelConfig(config: DuelConfig): void {
    const next = normalizeDuelConfig(config)
    window.localStorage.setItem(
        DUEL_CONFIG_KEY,
        JSON.stringify({ ...next, version: DUEL_CONFIG_VERSION })
    )
}

export function duelConfigSummary(config: DuelConfig): string {
    if (config.ranked) return 'Ranked'
    const gens = config.gens.map((gen) => `Gen ${gen}`).join(', ')
    const group =
        config.groups.length > 0
            ? config.groups.length === 1
                ? config.groups[0]
                : `${config.groups.length} groups`
            : config.group === 'both'
              ? 'Both groups'
              : config.group === 'boy-group'
                ? 'Boy groups'
                : 'Girl groups'
    if (config.game_mode === 'classic') {
        return config.groups.length > 0 ? `${group} · Classic` : `${group} · Classic · ${gens}`
    }
    if (config.game_mode === 'encore') {
        if (config.encore_pool === 'popular') {
            return 'Encore · Top 100 popular'
        }
        return `${group} · Encore · ${gens}`
    }
    const image = config.image_mode === 'zoom' ? 'Zoomed' : 'Pixelated'
    return config.groups.length > 0 ? `${group} · ${image}` : `${group} · ${image} · ${gens}`
}

export type { ImageMode }
