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
const DUEL_CONFIG_VERSION = 3
const DUEL_GAME_MODES: DuelGameMode[] = ['visual', 'classic', 'unshuffled', 'encore']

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

function defaultDuelConfig(mode: DuelGameMode = 'visual'): DuelConfig {
    return normalizeDuelConfig({
        ...DEFAULT_DUEL_CONFIG,
        game_mode: mode,
        gens: [...INFINITE_GEN_VALUES],
        groups: [],
        encore_groups: [],
        max_guesses:
            mode === 'visual' ? DEFAULT_DUEL_CONFIG.max_guesses : defaultMaxGuesses(mode),
    })
}

function sharedLobbySettings(config: DuelConfig) {
    return {
        max_players: config.max_players,
        round_seconds: config.round_seconds,
        pressure_seconds: config.pressure_seconds,
    }
}

interface StoredDuelConfig {
    version: number
    game_mode: DuelGameMode
    max_players: number
    round_seconds: DuelRoundSeconds
    pressure_seconds: DuelPressureSeconds
    modes: Partial<Record<DuelGameMode, DuelConfig>>
}

function emptyStoredDuelConfig(from: DuelConfig): StoredDuelConfig {
    const modes: Partial<Record<DuelGameMode, DuelConfig>> = {}
    for (const mode of DUEL_GAME_MODES) {
        modes[mode] = defaultDuelConfig(mode)
    }
    modes[from.game_mode] = from
    return {
        version: DUEL_CONFIG_VERSION,
        game_mode: from.game_mode,
        ...sharedLobbySettings(from),
        modes,
    }
}

function migrateLegacyDuelConfig(value: unknown): StoredDuelConfig {
    const raw = (value ?? {}) as {
        version?: number
        encore_pool?: unknown
        song_groups?: unknown
        encore_groups?: unknown
    }
    const legacy = normalizeDuelConfig(value)
    const roundSeconds =
        raw.version === 2 || raw.version === DUEL_CONFIG_VERSION ? legacy.round_seconds : 0
    const encorePool = isEncorePool(raw.encore_pool) ? raw.encore_pool : 'all'
    const encoreGroups = raw.encore_groups ?? raw.song_groups
    const modes: Partial<Record<DuelGameMode, DuelConfig>> = {}
    for (const mode of DUEL_GAME_MODES) {
        modes[mode] = normalizeDuelConfig({
            ...legacy,
            game_mode: mode,
            round_seconds: roundSeconds,
            encore_groups: mode === 'encore' ? encoreGroups : [],
            encore_pool: mode === 'encore' ? encorePool : 'all',
            groups: mode === 'encore' ? [] : legacy.groups,
            max_guesses: (guessOptionsFor(mode) as readonly number[]).includes(legacy.max_guesses)
                ? legacy.max_guesses
                : defaultMaxGuesses(mode),
        })
    }
    return {
        version: DUEL_CONFIG_VERSION,
        game_mode: legacy.game_mode,
        max_players: legacy.max_players,
        round_seconds: roundSeconds,
        pressure_seconds: legacy.pressure_seconds,
        modes,
    }
}

function readStoredDuelConfig(): StoredDuelConfig | null {
    if (typeof window === 'undefined') return null
    const saved = window.localStorage.getItem(DUEL_CONFIG_KEY)
    if (!saved) return null
    const parsed = JSON.parse(saved) as Partial<StoredDuelConfig> & { version?: number }
    if (parsed.version === DUEL_CONFIG_VERSION && parsed.modes && typeof parsed.modes === 'object') {
        const lastMode = isGameMode(parsed.game_mode) ? parsed.game_mode : 'visual'
        const shared = normalizeDuelConfig({
            ...defaultDuelConfig(lastMode),
            ...parsed,
            game_mode: lastMode,
        })
        const modes: Partial<Record<DuelGameMode, DuelConfig>> = {}
        for (const mode of DUEL_GAME_MODES) {
            const modeConfig = parsed.modes[mode]
            modes[mode] = modeConfig
                ? normalizeDuelConfig({
                      ...modeConfig,
                      game_mode: mode,
                      ...sharedLobbySettings(shared),
                  })
                : defaultDuelConfig(mode)
        }
        return {
            version: DUEL_CONFIG_VERSION,
            game_mode: lastMode,
            ...sharedLobbySettings(shared),
            modes,
        }
    }
    const migrated = migrateLegacyDuelConfig(parsed)
    writeStoredDuelConfig(migrated)
    return migrated
}

function writeStoredDuelConfig(stored: StoredDuelConfig): void {
    window.localStorage.setItem(DUEL_CONFIG_KEY, JSON.stringify(stored))
}

function composeDuelConfig(mode: DuelGameMode, stored: StoredDuelConfig): DuelConfig {
    return normalizeDuelConfig({
        ...(stored.modes[mode] ?? defaultDuelConfig(mode)),
        game_mode: mode,
        ...sharedLobbySettings({
            ...defaultDuelConfig(mode),
            max_players: stored.max_players,
            round_seconds: stored.round_seconds,
            pressure_seconds: stored.pressure_seconds,
        }),
    })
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

export function loadDuelConfig(mode?: DuelGameMode): DuelConfig {
    if (typeof window === 'undefined') {
        return mode ? defaultDuelConfig(mode) : DEFAULT_DUEL_CONFIG
    }
    try {
        const stored = readStoredDuelConfig()
        if (!stored) return mode ? defaultDuelConfig(mode) : DEFAULT_DUEL_CONFIG
        return composeDuelConfig(mode ?? stored.game_mode, stored)
    } catch {
        return mode ? defaultDuelConfig(mode) : DEFAULT_DUEL_CONFIG
    }
}

export function saveDuelConfig(config: DuelConfig): void {
    const next = normalizeDuelConfig(config)
    let stored: StoredDuelConfig
    try {
        stored = readStoredDuelConfig() ?? emptyStoredDuelConfig(next)
    } catch {
        stored = emptyStoredDuelConfig(next)
    }
    stored.version = DUEL_CONFIG_VERSION
    stored.game_mode = next.game_mode
    stored.max_players = next.max_players
    stored.round_seconds = next.round_seconds
    stored.pressure_seconds = next.pressure_seconds
    stored.modes[next.game_mode] = next
    writeStoredDuelConfig(stored)
}

export function switchDuelGameMode(current: DuelConfig, nextMode: DuelGameMode): DuelConfig {
    const currentConfig = normalizeDuelConfig(current)
    if (currentConfig.game_mode === nextMode) return currentConfig
    if (typeof window !== 'undefined') {
        try {
            saveDuelConfig(currentConfig)
            return composeDuelConfig(
                nextMode,
                readStoredDuelConfig() ?? emptyStoredDuelConfig(currentConfig)
            )
        } catch {
            // Fall through to defaults when storage is unavailable.
        }
    }
    return normalizeDuelConfig({
        ...defaultDuelConfig(nextMode),
        ...sharedLobbySettings(currentConfig),
        game_mode: nextMode,
    })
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
