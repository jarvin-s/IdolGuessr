import { supabase } from '@/lib/supabase'
import { noteSongStreak } from '@/lib/player'
import type { PlayMode } from '@/lib/music'
import type { SongCatalogItem } from '@/lib/songSearch'

export const SONG_STAGES = [0.1, 0.5, 2, 8, 15] as const
export const SONG_STAGE_LABELS = ['0.1s', '0.5s', '2s', '8s', '15s'] as const
export const SONG_SKIP_LABELS = [
    'Skip (+0.4s)',
    'Skip (+1.5s)',
    'Skip (+6s)',
    'Skip (+7s)',
    'Give up',
] as const

export type SongStageStatus = 'wrong' | 'skip' | 'correct' | 'unused'

export { isSongModeEnabled } from '@/lib/music'

export function pointsForStage(stage: number): number {
    return Math.max(0, 6 - stage)
}

export interface SongGroup {
    name: string
    count: number
    gen: number | null
    category: string | null
}

export interface SongGuessEntry {
    type: 'wrong' | 'skip' | 'correct'
    stage: number
    track_id?: number
    title?: string
    artist?: string
}

export interface SongAnswer {
    title: string
    artist: string
    artwork_url: string | null
    track_view_url: string | null
    giphy_id: string | null
}

export interface SongRoundState {
    daily_id?: number
    play_date?: string
    status: 'playing' | 'won' | 'lost'
    stage: number
    guesses: SongGuessEntry[]
}

export interface SongDailyRound {
    daily_id: number
    number: number
    preview_url: string
    clip_start_ms: number
    end_at: string
    server_now: string
    state: SongRoundState
    answer: SongAnswer | null
    catalog_version: number
}

export interface SongInfiniteRound {
    preview_url: string
    clip_start_ms: number
    next: { preview_url: string; clip_start_ms: number } | null
    catalog_version: number
}

export interface SongStreakPayload {
    current_streak: number
    max_streak: number
    total_games: number
    total_wins: number
    win_guesses: number
    guess_distribution: Record<string, number>
    last_played_on: string | null
}

export interface SongGuessResponse {
    status: 'playing' | 'won' | 'lost'
    stage: number
    guesses: SongGuessEntry[]
    streak?: SongStreakPayload | null
    answer?: SongAnswer | null
}

const CATALOG_CACHE_KEY = 'song-catalog-v2'
let memoryCatalog: { version: number; items: SongCatalogItem[] } | null = null
let memoryGroups: SongGroup[] | null = null

async function ensureAuthenticated(): Promise<void> {
    const {
        data: { session },
    } = await supabase.auth.getSession()
    if (session) return
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
}

export async function getMusicCatalogVersion(): Promise<number> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('music_catalog_version')
    if (error) throw error
    return Number(data ?? 1)
}

export async function getSongCatalog(
    knownVersion?: number
): Promise<SongCatalogItem[]> {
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
                    items?: SongCatalogItem[]
                }
                if (
                    parsed.version === version &&
                    Array.isArray(parsed.items) &&
                    parsed.items.length > 0
                ) {
                    memoryCatalog = { version, items: parsed.items }
                    return parsed.items
                }
            }
        } catch {
            // Ignore corrupt cache.
        }
    }

    const { data, error } = await supabase.rpc('get_song_catalog')
    if (error) throw error
    const items = ((data ?? []) as SongCatalogItem[]).map((row) => ({
        id: Number(row.id),
        title: String(row.title),
        artist_name: String(row.artist_name),
        group_name: row.group_name ? String(row.group_name) : null,
        search_terms: String(row.search_terms ?? ''),
        gen: row.gen != null ? Number(row.gen) : null,
        group_category: row.group_category ? String(row.group_category) : null,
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

export async function getSongGroups(): Promise<SongGroup[]> {
    if (memoryGroups) return memoryGroups
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('get_song_groups')
    if (error) throw error
    const rows = (data ?? []) as {
        name: string
        song_count: number
        gen: number | null
        group_category: string | null
    }[]
    memoryGroups = rows.map((r) => ({
        name: r.name,
        count: Number(r.song_count),
        gen: r.gen != null ? Number(r.gen) : null,
        category: r.group_category ?? null,
    }))
    return memoryGroups
}

export async function getSongDaily(): Promise<SongDailyRound> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('get_song_daily')
    if (error) throw error
    return data as SongDailyRound
}

export async function startSongRound(
    groups: string[] = [],
    exclude: number[] = []
): Promise<SongInfiniteRound> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('start_song_round', {
        p_groups: groups.length > 0 ? groups : null,
        p_exclude: exclude,
    })
    if (error) throw error
    return data as SongInfiniteRound
}

export async function submitSongGuess(
    difficulty: PlayMode,
    guessId: number | null
): Promise<SongGuessResponse> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('submit_song_guess', {
        p_difficulty: difficulty,
        p_guess_id: guessId,
    })
    if (error) throw error
    const result = data as SongGuessResponse
    if (result.streak) noteSongStreak(difficulty, result.streak)
    return result
}

export async function reportSongPreviewFailure(
    difficulty: PlayMode,
    groups: string[] = []
): Promise<SongInfiniteRound | { retry: boolean }> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('report_song_preview_failure', {
        p_difficulty: difficulty,
        p_groups: groups.length > 0 ? groups : null,
    })
    if (error) throw error
    return data as SongInfiniteRound | { retry: boolean }
}

export function deriveStageStatuses(
    guesses: SongGuessEntry[]
): SongStageStatus[] {
    const statuses: SongStageStatus[] = [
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
