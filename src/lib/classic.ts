import { getImageUrl, supabase } from '@/lib/supabase'
import { applyClassicGame, getClassicGame, noteClassicStreak, type StreakRow } from '@/lib/player'
import { classicMaxGuesses } from '@/utils/classicInfiniteSettings'
import { activeGenFilter } from '@/utils/genFilter'

export type ClassicMode = 'daily' | 'infinite'
export type ClassicStatus = 'in_progress' | 'won' | 'gave_up'
export type AttributeStatus = 'correct' | 'partial' | 'wrong' | 'higher' | 'lower'
export type ClassicGroup = 'boy-group' | 'girl-group' | 'both'

export interface AttributeCell {
    value: string | number | null
    status: AttributeStatus
    matched?: string[]
}

export interface ClassicFeedback {
    id: number
    name: string
    group_category: string
    base64_group: string
    img_bucket: string
    group: AttributeCell
    gender: AttributeCell
    gen: AttributeCell
    agency: AttributeCell
    nationality: AttributeCell
    positions: AttributeCell
    birth_year: AttributeCell
    height: AttributeCell
}

export interface ClassicAnswer {
    id: number
    name: string
    group_name: string
    group_category: string
    base64_group: string
    img_bucket: string
    gender: string
    gen: number | null
    agency: string
    nationality: string
    positions: string
    birth_year: number
    height: number
}

export interface ClassicCandidate {
    id: number
    name: string
    groupName: string
    groupCategory: string
    base64Group: string
    imgBucket: string
    gen: number | null
    gender: 'Male' | 'Female' | 'Genderless' | null
}

export function matchesClassicGroup(
    idol: { groupCategory: string; gender?: string | null },
    filter: ClassicGroup,
) {
    if (filter === 'both' || idol.groupCategory === filter || idol.gender === 'Genderless') return true
    if (idol.groupCategory !== 'mixed-group') return false
    if (filter === 'girl-group') return idol.gender === 'Female'
    if (filter === 'boy-group') return idol.gender === 'Male'
    return false
}

export interface ClassicGame {
    guesses: ClassicFeedback[]
    status: ClassicStatus | null
    groupFilter: ClassicGroup
    genFilter: number[] | null
    maxGuesses: number | null
    dailyId: number | null
    answer: ClassicAnswer | null
    reuseFilters?: boolean
}

export interface ClassicDaily {
    dailyId: number
    endAt: string
    serverNow: string
    winCount: number
    yesterdayName: string | null
    yesterdayNumber: number | null
    poolVersion: string
    game: ClassicGame
}

const COLUMNS = ['group', 'gender', 'gen', 'agency', 'nationality', 'positions', 'birth_year', 'height'] as const

let poolPromise: Promise<ClassicCandidate[]> | null = null
let poolVersion: string | null = null
let poolGeneration = 0
let poolSync: Promise<ClassicCandidate[] | null> | null = null
let poolSyncedAt = 0
const POOL_SYNC_COOLDOWN = 5 * 60 * 1000

export function classicPoolVersion(pool: ClassicCandidate[]) {
    let maxId = 0
    for (const idol of pool) {
        if (idol.id > maxId) maxId = idol.id
    }
    return `${pool.length}:${maxId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

function matchedList(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) return undefined
    const items = value.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    return items.length > 0 ? items : undefined
}

function cell(value: unknown): AttributeCell {
    const record = isRecord(value) ? value : {}
    const raw = record.value
    const status = record.status
    return {
        value: typeof raw === 'string' || typeof raw === 'number' ? raw : raw == null ? null : String(raw),
        status:
            status === 'correct' || status === 'partial' || status === 'wrong' || status === 'higher' || status === 'lower'
                ? status
                : 'wrong',
        matched: matchedList(record.matched),
    }
}

function feedback(value: unknown): ClassicFeedback | null {
    if (!isRecord(value) || typeof value.name !== 'string') return null
    const id = typeof value.id === 'number' ? value.id : Number(value.id)
    if (!Number.isFinite(id)) return null
    return {
        id,
        name: value.name,
        group_category: typeof value.group_category === 'string' ? value.group_category : '',
        base64_group: typeof value.base64_group === 'string' ? value.base64_group : '',
        img_bucket: typeof value.img_bucket === 'string' ? value.img_bucket : '',
        group: cell(value.group),
        gender: cell(value.gender),
        gen: cell(value.gen),
        agency: cell(value.agency),
        nationality: cell(value.nationality),
        positions: cell(value.positions),
        birth_year: cell(value.birth_year),
        height: cell(value.height),
    }
}

export function parseClassicFeedbackList(value: unknown): ClassicFeedback[] {
    if (!Array.isArray(value)) return []
    return value.flatMap((row) => {
        const parsed = feedback(row)
        return parsed ? [parsed] : []
    })
}

function answer(value: unknown): ClassicAnswer | null {
    if (!isRecord(value) || typeof value.name !== 'string') return null
    const id = typeof value.id === 'number' ? value.id : Number(value.id)
    if (!Number.isFinite(id)) return null
    return {
        id,
        name: value.name,
        group_name: typeof value.group_name === 'string' ? value.group_name : '',
        group_category: typeof value.group_category === 'string' ? value.group_category : '',
        base64_group: typeof value.base64_group === 'string' ? value.base64_group : '',
        img_bucket: typeof value.img_bucket === 'string' ? value.img_bucket : '',
        gender: typeof value.gender === 'string' ? value.gender : '',
        gen: typeof value.gen === 'number' ? value.gen : null,
        agency: typeof value.agency === 'string' ? value.agency : '',
        nationality: typeof value.nationality === 'string' ? value.nationality : '',
        positions: typeof value.positions === 'string' ? value.positions : '',
        birth_year: typeof value.birth_year === 'number' ? value.birth_year : 0,
        height: typeof value.height === 'number' ? value.height : 0,
    }
}

function remember(
    difficulty: 'daily' | 'infinite',
    row: Record<string, unknown>,
    extra?: { dailyId?: number | null; groupFilter?: ClassicGroup; genFilter?: number[] | null; maxGuesses?: number | null },
) {
    const current = getClassicGame(difficulty)
    const status = row.status
    applyClassicGame(difficulty, {
        guesses: parseClassicFeedbackList(row.guesses ?? current?.guesses ?? []),
        status: status === 'in_progress' || status === 'won' || status === 'gave_up' ? status : (current?.status ?? null),
        groupFilter:
            extra?.groupFilter ??
            (row.group_filter === 'boy-group' || row.group_filter === 'girl-group' || row.group_filter === 'both'
                ? row.group_filter
                : undefined),
        genFilter: extra?.genFilter !== undefined ? extra.genFilter : 'gen_filter' in row ? activeGenFilter(row.gen_filter) : undefined,
        maxGuesses:
            extra?.maxGuesses !== undefined
                ? extra.maxGuesses
                : 'max_guesses' in row
                  ? classicMaxGuesses(row.max_guesses)
                  : undefined,
        dailyId: extra?.dailyId === undefined ? undefined : extra.dailyId,
        answer: row.answer === undefined ? undefined : answer(row.answer),
    })
}

export function idolPortrait(idol: {
    groupCategory?: string
    group_category?: string
    base64Group?: string
    base64_group?: string
    imgBucket?: string
    img_bucket?: string
}) {
    return getImageUrl(
        '',
        idol.imgBucket ?? idol.img_bucket ?? '',
        'clear',
        'unlimited',
        idol.groupCategory ?? idol.group_category,
        idol.base64Group ?? idol.base64_group,
    )
}

function fetchClassicPool() {
    const generation = ++poolGeneration
    const run = (async () => {
        const { data, error } = await supabase.rpc('get_classic_pool')
        if (error) throw new Error(error.message)
        const idols = ((data ?? []) as Array<Record<string, unknown>>).flatMap((row): ClassicCandidate[] => {
            const id = typeof row.id === 'number' ? row.id : Number(row.id)
            if (!Number.isFinite(id) || typeof row.name !== 'string') return []
            return [
                {
                    id,
                    name: row.name,
                    groupName: typeof row.group_name === 'string' ? row.group_name : '',
                    groupCategory: typeof row.group_category === 'string' ? row.group_category : '',
                    base64Group: typeof row.base64_group === 'string' ? row.base64_group : '',
                    imgBucket: typeof row.img_bucket === 'string' ? row.img_bucket : '',
                    gen: typeof row.gen === 'number' ? row.gen : null,
                    gender:
                        row.gender === 'Male' || row.gender === 'Female' || row.gender === 'Genderless'
                            ? row.gender
                            : null,
                },
            ]
        })
        if (generation === poolGeneration) poolVersion = classicPoolVersion(idols)
        return idols
    })().catch((error: unknown) => {
        if (generation === poolGeneration) {
            poolPromise = null
            poolVersion = null
        }
        throw error
    })
    poolPromise = run
    return run
}

export async function getClassicPool(expectedVersion?: string): Promise<ClassicCandidate[]> {
    if (expectedVersion && poolVersion !== null && expectedVersion !== poolVersion) {
        poolPromise = null
        poolVersion = null
    }
    const idols = await (poolPromise ?? fetchClassicPool())
    if (!expectedVersion || classicPoolVersion(idols) === expectedVersion) return idols
    poolPromise = null
    poolVersion = null
    return fetchClassicPool()
}

export function syncClassicPool(force = false): Promise<ClassicCandidate[] | null> {
    if (poolSync) return poolSync
    const cooldown = force ? 1000 : POOL_SYNC_COOLDOWN
    if (Date.now() - poolSyncedAt < cooldown) return Promise.resolve(null)
    poolSync = (async () => {
        try {
            const { data, error } = await supabase.rpc('classic_pool_version')
            if (error || typeof data !== 'string' || data.length === 0) return null
            if (data === poolVersion) return null
            return await getClassicPool(data)
        } catch {
            return null
        }
    })().finally(() => {
        poolSync = null
        poolSyncedAt = Date.now()
    })
    return poolSync
}

export async function loadClassicDaily(): Promise<ClassicDaily> {
    const { data, error } = await supabase.rpc('get_current_classic_daily')
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not load today')
    const dailyId = typeof data.daily_id === 'number' ? data.daily_id : Number(data.daily_id)
    const winCount = typeof data.win_count === 'number' ? data.win_count : Number(data.win_count)
    const yesterdayNumber =
        typeof data.yesterday_number === 'number' ? data.yesterday_number : Number(data.yesterday_number)
    remember('daily', data, { dailyId })
    return {
        dailyId,
        endAt: typeof data.end_at === 'string' ? data.end_at : '',
        serverNow: typeof data.server_now === 'string' ? data.server_now : new Date().toISOString(),
        winCount: Number.isFinite(winCount) ? winCount : 0,
        yesterdayName: typeof data.yesterday_name === 'string' && data.yesterday_name.length > 0 ? data.yesterday_name : null,
        yesterdayNumber: Number.isFinite(yesterdayNumber) ? yesterdayNumber : null,
        poolVersion: typeof data.pool_version === 'string' ? data.pool_version : '',
        game: getClassicGame('daily') ?? {
            guesses: [],
            status: 'in_progress',
            groupFilter: 'both',
            genFilter: null,
            maxGuesses: null,
            dailyId,
            answer: null,
        },
    }
}

export async function startClassicRound(
    group: ClassicGroup = 'both',
    gens?: number[] | null,
    maxGuesses?: number | null,
    reuseFilters?: boolean,
) {
    const genFilter = activeGenFilter(gens)
    const guessLimit = classicMaxGuesses(maxGuesses)
    const { data, error } = await supabase.rpc('start_classic_round', {
        p_group: group,
        p_gens: genFilter,
        p_max_guesses: guessLimit,
        p_reuse: reuseFilters ?? null,
    })
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not start a round')
    remember('infinite', data, {
        groupFilter: group,
        genFilter: 'gen_filter' in data ? activeGenFilter(data.gen_filter) : genFilter,
        maxGuesses: 'max_guesses' in data ? classicMaxGuesses(data.max_guesses) : guessLimit,
        dailyId: null,
    })
    return {
        game: getClassicGame('infinite'),
        poolVersion: typeof data.pool_version === 'string' ? data.pool_version : '',
    }
}

export async function submitClassic(mode: ClassicMode, guessId: number) {
    const { data, error } = await supabase.rpc('submit_classic_guess', {
        p_difficulty: mode,
        p_guess_id: guessId,
    })
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not submit that guess')
    remember(mode, data)
    const status =
        data.status === 'in_progress' || data.status === 'won' || data.status === 'gave_up' ? data.status : null
    if (data.solved === true || status === 'gave_up') noteClassicStreak(mode, data.streak as StreakRow | null)
    return {
        solved: data.solved === true,
        status,
        guesses: parseClassicFeedbackList(data.guesses),
        answer: answer(data.answer),
    }
}

export async function giveUpClassic(mode: ClassicMode) {
    const { data, error } = await supabase.rpc('give_up_classic', { p_difficulty: mode })
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not reveal the answer')
    remember(mode, data)
    noteClassicStreak(mode, data.streak as StreakRow | null)
    return answer(data.answer)
}

export async function getAvailableClassicDailyDates(): Promise<{
    dates: string[]
    firstDate: string | null
    lastDate: string | null
}> {
    const { data, error } = await supabase.rpc('get_available_classic_daily_dates')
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

export async function loadClassicDailyByDate(date: string): Promise<{
    dailyId: number
    playDate: string
    poolVersion: string
    game: ClassicGame
} | null> {
    const { data, error } = await supabase.rpc('get_classic_daily_by_date', {
        p_play_date: date,
    })
    if (error) throw new Error(error.message)
    if (!isRecord(data)) return null
    const dailyId = typeof data.daily_id === 'number' ? data.daily_id : Number(data.daily_id)
    if (!Number.isFinite(dailyId)) return null
    return {
        dailyId,
        playDate: typeof data.play_date === 'string' ? data.play_date.slice(0, 10) : date,
        poolVersion: typeof data.pool_version === 'string' ? data.pool_version : '',
        game: {
            guesses: [],
            status: 'in_progress',
            groupFilter: 'both',
            genFilter: null,
            maxGuesses: null,
            dailyId,
            answer: null,
        },
    }
}

export async function submitClassicHistoryGuess(date: string, guessId: number) {
    const { data, error } = await supabase.rpc('judge_classic_history_guess', {
        p_play_date: date,
        p_guess_id: guessId,
    })
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not submit that guess')
    const guess = feedback(data.guess)
    if (!guess) throw new Error('Could not submit that guess')
    return {
        guess,
        solved: data.solved === true,
        status: data.solved === true ? ('won' as const) : ('in_progress' as const),
        answer: answer(data.answer),
    }
}

export async function revealClassicHistory(date: string) {
    const { data, error } = await supabase.rpc('reveal_classic_history', {
        p_play_date: date,
    })
    if (error || !isRecord(data)) throw new Error(error?.message ?? 'Could not reveal the answer')
    return answer(data.answer)
}

export function guessShareLines(guesses: ClassicFeedback[]) {
    return guesses
        .map((guess) =>
            COLUMNS.map((column) => {
                const status = guess[column]?.status
                if (status === 'correct') return '🟩'
                if (status === 'partial') return '🟧'
                if (status === 'higher') return '🔼'
                if (status === 'lower') return '🔽'
                return '🟥'
            }).join(''),
        )
        .join('\n')
}
