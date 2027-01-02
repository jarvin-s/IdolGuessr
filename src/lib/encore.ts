import { ensureBrowserSession, supabase } from '@/lib/supabase'
import { noteEncoreStreak } from '@/lib/player'
import type { PlayMode } from '@/lib/music'
import type { EncoreCatalogItem } from '@/lib/encoreSearch'

export const ENCORE_STAGES = [0.1, 0.5, 2, 8, 15] as const
export const ENCORE_STAGE_LABELS = ['0.1s', '0.5s', '2s', '8s', '15s'] as const
export const ENCORE_SKIP_LABELS = [
    'Skip (+0.4s)',
    'Skip (+1.5s)',
    'Skip (+6s)',
    'Skip (+7s)',
    'Give up',
] as const

export type EncoreStageStatus = 'wrong' | 'skip' | 'correct' | 'unused'

export { isEncoreModeEnabled } from '@/lib/music'

export function pointsForStage(stage: number): number {
    return Math.max(0, 6 - stage)
}

export interface EncoreGroup {
    name: string
    count: number
    gen: number | null
    category: string | null
}

export interface EncoreGuessEntry {
    type: 'wrong' | 'skip' | 'correct'
    stage: number
    track_id?: number
    title?: string
    artist?: string
}

export interface EncoreAnswer {
    title: string
    artist: string
    artwork_url: string | null
    track_view_url: string | null
    giphy_id: string | null
}

export interface EncoreRoundState {
    daily_id?: number
    play_date?: string
    status: 'playing' | 'won' | 'lost'
    stage: number
    guesses: EncoreGuessEntry[]
}

export interface EncoreDailyRound {
    daily_id: number
    number: number
    preview_url: string
    clip_start_ms: number
    end_at: string
    server_now: string
    state: EncoreRoundState
    answer: EncoreAnswer | null
    catalog_version: number
    completed_count: number | null
}

export interface EncoreInfiniteRound {
    preview_url: string
    clip_start_ms: number
    next: { preview_url: string; clip_start_ms: number } | null
    catalog_version: number
    status?: 'playing' | 'won' | 'lost'
    stage?: number
    guesses?: EncoreGuessEntry[]
    groups?: string[]
    selected_groups?: string[]
    group_type?: string
    gens?: number[]
    answer?: EncoreAnswer | null
}

export interface EncoreStreakPayload {
    current_streak: number
    max_streak: number
    total_games: number
    total_wins: number
    win_guesses: number
    guess_distribution: Record<string, number>
    last_played_on: string | null
}

export interface EncoreGuessResponse {
    status: 'playing' | 'won' | 'lost'
    stage: number
    guesses: EncoreGuessEntry[]
    streak?: EncoreStreakPayload | null
    answer?: EncoreAnswer | null
}

const CATALOG_CACHE_KEY = 'encore-catalog-v3'
let memoryCatalog: { version: number; items: EncoreCatalogItem[] } | null = null
let memoryGroups: EncoreGroup[] | null = null
let memoryPopularGroups: EncoreGroup[] | null = null

async function ensureAuthenticated(): Promise<void> {
    const session = await ensureBrowserSession()
    if (!session) throw new Error('Could not start a session')
}

export async function getMusicCatalogVersion(): Promise<number> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('music_catalog_version')
    if (error) throw error
    return Number(data ?? 1)
}

export async function getEncoreCatalog(
    knownVersion?: number
): Promise<EncoreCatalogItem[]> {
    await ensureAuthenticated()
    const version = knownVersion ?? (await getMusicCatalogVersion())

    if (memoryCatalog && memoryCatalog.version === version) {
        return memoryCatalog.items
    }

    if (typeof window !== 'undefined') {
        try {
            const raw = localStorage.getItem(CATALOG_CACHE_KEY)
            if (raw) {
                const parsed = JSON.parse(raw) as {
                    version?: number
                    items?: EncoreCatalogItem[]
                }
                if (
                    parsed.version === version &&
                    Array.isArray(parsed.items) &&
                    parsed.items.length > 0 &&
                    parsed.items.every((item) => typeof item.popular === 'boolean')
                ) {
                    memoryCatalog = { version, items: parsed.items }
                    return parsed.items
                }
            }
        } catch {
            // Ignore corrupt cache.
        }
    }

    const { data, error } = await supabase.rpc('get_encore_catalog')
    if (error) throw error
    const items = ((data ?? []) as EncoreCatalogItem[]).map((row) => ({
        id: Number(row.id),
        title: String(row.title),
        artist_name: String(row.artist_name),
        group_name: row.group_name ? String(row.group_name) : null,
        search_terms: String(row.search_terms ?? ''),
        gen: row.gen != null ? Number(row.gen) : null,
        group_category: row.group_category ? String(row.group_category) : null,
        popular: Boolean(row.popular),
    }))

    memoryCatalog = { version, items }
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(
                CATALOG_CACHE_KEY,
                JSON.stringify({ version, items })
            )
        } catch {
            // Ignore quota errors.
        }
    }
    return items
}

export async function getEncoreGroups(popular = false): Promise<EncoreGroup[]> {
    if (popular && memoryPopularGroups) return memoryPopularGroups
    if (!popular && memoryGroups) return memoryGroups
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc(
        'get_encore_groups',
        popular ? { p_popular: true } : undefined
    )
    if (error) throw error
    const rows = (data ?? []) as {
        name: string
        song_count: number
        gen: number | null
        group_category: string | null
    }[]
    const groups = rows.map((r) => ({
        name: r.name,
        count: Number(r.song_count),
        gen: r.gen != null ? Number(r.gen) : null,
        category: r.group_category ?? null,
    }))
    if (popular) memoryPopularGroups = groups
    else memoryGroups = groups
    return groups
}

function asCompletedCount(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '') {
        const count = Number(value)
        return Number.isFinite(count) ? count : null
    }
    return null
}

function asEncoreDailyRound(data: unknown): EncoreDailyRound {
    const round = data as EncoreDailyRound
    return {
        ...round,
        completed_count: asCompletedCount(
            (data as { completed_count?: unknown } | null)?.completed_count
        ),
    }
}

export async function getEncoreDaily(): Promise<EncoreDailyRound> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('get_encore_daily')
    if (error) throw error
    return asEncoreDailyRound(data)
}

export interface EncoreDailyDates {
    dates: string[]
    firstDate: string | null
    lastDate: string | null
}

export async function getAvailableEncoreDailyDates(): Promise<EncoreDailyDates> {
    const { data, error } = await supabase.rpc(
        'get_available_encore_daily_dates'
    )
    if (error) return { dates: [], firstDate: null, lastDate: null }
    const dates = ((data ?? []) as { play_date?: string }[])
        .map((row) => String(row.play_date ?? '').slice(0, 10))
        .filter((date) => date.length === 10)
    return {
        dates,
        firstDate: dates.length > 0 ? dates[0] : null,
        lastDate: dates.length > 0 ? dates[dates.length - 1] : null,
    }
}

export async function getEncoreDailyByDate(
    date: string
): Promise<EncoreDailyRound> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('get_encore_daily_by_date', {
        p_play_date: date,
    })
    if (error) throw error
    return asEncoreDailyRound(data)
}

export async function submitEncoreHistoryGuess(
    date: string,
    guessId: number | null,
    guesses: EncoreGuessEntry[]
): Promise<EncoreGuessResponse> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('submit_encore_history_guess', {
        p_play_date: date,
        p_guess_id: guessId,
        p_guesses: guesses,
    })
    if (error) throw error
    return data as EncoreGuessResponse
}

export async function startEncoreRound(
    groups: string[] = [],
    exclude: number[] = [],
    filters?: {
        groupType?: string
        gens?: number[]
        selectedGroups?: string[]
    }
): Promise<EncoreInfiniteRound> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('start_encore_round', {
        p_groups: groups.length > 0 ? groups : null,
        p_exclude: exclude,
        p_group_type: filters?.groupType ?? null,
        p_gens: filters?.gens ?? null,
        p_selected_groups: filters?.selectedGroups ?? null,
    })
    if (error) throw error
    return data as EncoreInfiniteRound
}

export async function resumeEncoreRound(): Promise<EncoreInfiniteRound | null> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('resume_encore_round')
    if (error) throw error
    if (!data || typeof data !== 'object') return null
    return data as EncoreInfiniteRound
}

export async function submitEncoreGuess(
    difficulty: PlayMode,
    guessId: number | null
): Promise<EncoreGuessResponse> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('submit_encore_guess', {
        p_difficulty: difficulty,
        p_guess_id: guessId,
    })
    if (error) throw error
    const result = data as EncoreGuessResponse
    if (result.streak) noteEncoreStreak(difficulty, result.streak)
    return result
}

export async function reportEncorePreviewFailure(
    difficulty: PlayMode,
    groups: string[] = []
): Promise<EncoreInfiniteRound | { retry: boolean }> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('report_encore_preview_failure', {
        p_difficulty: difficulty,
        p_groups: groups.length > 0 ? groups : null,
    })
    if (error) throw error
    return data as EncoreInfiniteRound | { retry: boolean }
}

export function deriveStageStatuses(
    guesses: EncoreGuessEntry[]
): EncoreStageStatus[] {
    const statuses: EncoreStageStatus[] = [
        'unused',
        'unused',
        'unused',
        'unused',
        'unused',
    ]
    for (let i = 0; i < Math.min(5, guesses.length); i += 1) {
        statuses[i] = guesses[i].type
    }
    return statuses
}
