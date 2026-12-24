import { INFINITE_GEN_VALUES } from '@/utils/genFilter'
import { isImageMode, type ImageMode } from '@/utils/difficulty'
import type {
    DuelConfig,
    DuelGameMode,
    DuelGroup,
    DuelMaxGuesses,
    DuelRoundSeconds,
} from '@/lib/duels/types'

export const DUEL_CONFIG_KEY = 'idol-guessr-duel-config'
const DUEL_CONFIG_VERSION = 2

export const DUEL_MIN_PLAYERS = 2
export const DUEL_MAX_PLAYERS = 20
export const DUEL_ROUND_SECOND_OPTIONS = [20, 30, 45, 60] as const
export const DUEL_GUESS_OPTIONS = [4, 6] as const
export const CLASSIC_GUESS_OPTIONS = [4, 6, 8, 10] as const
export const SONG_GUESS_OPTIONS = [5] as const

export const DEFAULT_DUEL_CONFIG: DuelConfig = {
    game_mode: 'visual',
    image_mode: 'pixelated',
    group: 'both',
    gens: [...INFINITE_GEN_VALUES],
    song_groups: [],
    max_players: DUEL_MAX_PLAYERS,
    round_seconds: 0,
    max_guesses: 6,
}

function isGroup(value: unknown): value is DuelGroup {
    return value === 'boy-group' || value === 'girl-group' || value === 'both'
}

function isGameMode(value: unknown): value is DuelGameMode {
    return value === 'visual' || value === 'classic' || value === 'unshuffled' || value === 'song'
}

function normalizeSongGroups(value: unknown): string[] {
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

export function guessOptionsFor(mode: DuelGameMode): readonly DuelMaxGuesses[] {
    if (mode === 'classic') return CLASSIC_GUESS_OPTIONS
    if (mode === 'song') return SONG_GUESS_OPTIONS
    return DUEL_GUESS_OPTIONS
}

export function defaultMaxGuesses(mode: DuelGameMode): DuelMaxGuesses {
    if (mode === 'classic') return 6
    if (mode === 'song') return 5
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
    const raw = (value ?? {}) as Partial<DuelConfig>
    const allowed = INFINITE_GEN_VALUES as readonly number[]
    const gens = Array.isArray(raw.gens)
        ? [...new Set(raw.gens.filter((gen): gen is number => typeof gen === 'number' && allowed.includes(gen)))].sort(
              (a, b) => a - b
          )
        : []
    return {
        game_mode: isGameMode(raw.game_mode) ? raw.game_mode : 'visual',
        image_mode: isImageMode(raw.image_mode) ? raw.image_mode : 'pixelated',
        group: isGroup(raw.group) ? raw.group : 'both',
        gens: gens.length > 0 ? gens : [...INFINITE_GEN_VALUES],
        song_groups: normalizeSongGroups(raw.song_groups),
        max_players: isMaxPlayers(raw.max_players) ? raw.max_players : DUEL_MAX_PLAYERS,
        round_seconds: isRoundSeconds(raw.round_seconds) ? raw.round_seconds : 0,
        max_guesses: clampMaxGuesses(
            isGameMode(raw.game_mode) ? raw.game_mode : 'visual',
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
        config.group === 'both'
            ? 'Both groups'
            : config.group === 'boy-group'
              ? 'Boy groups'
              : 'Girl groups'
    if (config.game_mode === 'classic') {
        return `${group} · Classic · ${gens}`
    }
    if (config.game_mode === 'song') {
        const groups =
            config.song_groups.length === 0
                ? 'All groups'
                : config.song_groups.length === 1
                  ? config.song_groups[0]
                  : `${config.song_groups.length} groups`
        return `Song · ${groups}`
    }
    const image = config.image_mode === 'zoom' ? 'Zoomed' : 'Pixelated'
    return `${group} · ${image} · ${gens}`
}

export type { ImageMode }
