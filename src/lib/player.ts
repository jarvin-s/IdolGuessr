'use client'

import {
    getMultipleRandomHangulImages,
    getMultipleRandomUnlimitedImages,
    clearBrowserSession,
    supabase,
    type DailyImage,
    type HangulImage,
} from '@/lib/supabase'
import { revealInfiniteGroup, setVisualGroups } from '@/lib/game/actions'
import { encodeIdolName, HIDDEN_IDOL_NAME, visibleIdolName } from '@/utils/encoding'
import type { ImageMode, InfiniteDifficulty } from '@/utils/difficulty'
import type {
    DailyCompletion,
    DailyProgress,
    HangulGameState,
    HangulStats,
    UnlimitedGameState,
    UnlimitedStats,
    UserStats,
} from '@/components/stats/UserStats'
import type {
    ClassicAnswer,
    ClassicFeedback,
    ClassicGame,
    ClassicStatus,
} from '@/lib/classic'
import { activeGenFilter } from '@/utils/genFilter'
import { classicMaxGuesses } from '@/utils/classicInfiniteSettings'
import type { RankedStats } from '@/lib/ranked/types'
import type { PlayerAward } from '@/lib/duels/types'
import { parsePlayerAwards } from '@/lib/playerAwards'
import {
    issuedIdolAllowed,
    type ActiveRoundSnapshot,
} from '@/lib/roundRestart'
import {
    listUnfinishedVisualRuns,
    parseGenList,
    parseGroupFilter,
    parseNameList,
    pickVisualResumeSlot,
    type UnfinishedVisualRun,
} from '@/lib/savedGameResume'
import {
    confirmVisualGroups,
    loadVisualGroups,
    rememberVisualGroups,
    resolveVisualGroupsSync,
    visualGroupsKnown,
} from '@/utils/visualGroups'

export interface StreakRow {
    mode: string
    difficulty: string
    image_mode: string
    current_streak: number
    max_streak: number
    total_games: number
    total_wins: number
    win_guesses: number
    guess_distribution: Record<string, number>
    last_played_on: string | null
    imported_max_streak: number
    leaderboard_eligible: boolean
}

export interface PlayerProfile {
    id: string
    nickname: string | null
    avatar_url: string | null
    is_anonymous: boolean
    input_mode: 'keyboard' | 'text'
    theme: 'light' | 'dark' | 'system'
    difficulty: InfiniteDifficulty
    image_mode: ImageMode
    group_filter: 'boy-group' | 'girl-group' | 'both'
    gen_filter: number[]
    hangul_group_filter: 'boy-group' | 'girl-group' | 'both'
    game_mode: 'daily' | 'unlimited' | 'hangul'
    seen_notices: Record<string, unknown>
    nickname_changed_at: string | null
    legacy_imported_at: string | null
    created_at: string
    badges?: PlayerAward[]
}

interface ActiveGame {
    mode: string
    difficulty: string
    image_mode: string
    guesses: Array<'correct' | 'incorrect' | 'empty'> | ClassicFeedback[]
    guess_text: string[]
    status?: ClassicStatus | null
    group_filter?: string | null
    gen_filter?: number[] | null
    max_guesses?: number | null
    reuse_filters?: boolean | null
    visual_groups?: string[] | null
    groups?: string[] | null
    selected_groups?: string[] | null
    group_type?: string | null
    gens?: number[] | null
    stage?: number | null
    updated_at?: string | null
    daily_id?: number | null
    answer?: ClassicAnswer | null
    hints_remaining: number | null
    skips_remaining: number | null
    last_outcome: string | null
    queue?: Array<{
        id?: number
        name?: string
        hangul_name?: string
        group_type?: string
        img_bucket?: string
        group_category?: string
        base64_group?: string
        base64_idol?: string
        group_name?: string
        zoom_x?: number | null
        zoom_y?: number | null
    }>
    queue_index?: number
    idol: {
        id?: number
        name?: string
        hangul_name?: string
        group_type?: string
        img_bucket?: string
        group_category?: string
        base64_group?: string
        base64_idol?: string
        group_name?: string
        gen?: number
        zoom_x?: number | null
        zoom_y?: number | null
    } | null
}

interface DailyOverview {
    daily_id: number
    guesses: string[] | null
    status: 'in_progress' | 'won' | 'lost' | null
    guess_count: number | null
    absent_letters: string[] | null
    answer: string | null
}

interface Overview {
    profile: PlayerProfile
    streaks: StreakRow[]
    daily: DailyOverview | null
    active_games: ActiveGame[]
    ranked: RankedStats | null
}

export interface GuessVerdict {
    correct: boolean
    status: 'in_progress' | 'won' | 'lost'
    answer: string | null
    absentLetters: string[]
    guessCount: number
    guesses: string[]
    promptGuest: boolean
    streak: StreakRow | null
}

const listeners = new Set<() => void>()
let overview: Overview | null = null
let ready = false
let overviewRequest: Promise<Overview | null> | null = null
let queuedOverviewRequest: Promise<Overview | null> | null = null

function emit() {
    listeners.forEach((listener) => listener())
}

export function subscribePlayer(listener: () => void) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function playerReady() {
    return ready
}

export function getProfile(): PlayerProfile | null {
    return overview?.profile ?? null
}

export function getStreaks(): StreakRow[] {
    return overview?.streaks ?? []
}

export function getRanked(): RankedStats | null {
    return overview?.ranked ?? null
}

function findStreak(mode: string, difficulty = '', imageMode = '') {
    return (
        overview?.streaks.find(
            (row) =>
                row.mode === mode &&
                row.difficulty === difficulty &&
                row.image_mode === imageMode,
        ) ?? null
    )
}

export function distribution(
    row: StreakRow | null,
    size = 6
): UserStats['guessDistribution'] {
    const source = row?.guess_distribution ?? {}
    const out: Record<number, number> = {}
    for (let i = 1; i <= size; i += 1) {
        out[i] = Number(source[String(i)] ?? 0)
    }
    return out
}

export function getDailyStats(): UserStats {
    const row = findStreak('daily')
    const daily = overview?.daily
    const finished = daily?.status === 'won' || daily?.status === 'lost'
    const today = new Date().toDateString()
    const completions: UserStats['dailyCompletions'] = {}
    if (finished && daily) {
        const completion: DailyCompletion = {
            date: today,
            imageId: daily.daily_id,
            completed: true,
            won: daily.status === 'won',
            guessCount: daily.status === 'won' ? daily.guess_count ?? 0 : 0,
            correctAnswer: (daily.answer ?? '').toUpperCase(),
            guessAttempts: daily.guesses ?? [],
        }
        completions[today] = completion
    }
    return {
        totalGames: row?.total_games ?? 0,
        totalWins: row?.total_wins ?? 0,
        currentStreak: row?.current_streak ?? 0,
        maxStreak: row?.max_streak ?? 0,
        guessDistribution: distribution(row),
        lastPlayedDate: row?.last_played_on ? new Date(row.last_played_on).toDateString() : '',
        todayCompleted: finished,
        dailyCompletions: completions,
    }
}

export function getUnlimitedStats(difficulty: InfiniteDifficulty, mode: ImageMode): UnlimitedStats {
    const row = findStreak('infinite', difficulty, mode)
    return {
        totalGames: row?.total_games ?? 0,
        totalWins: row?.total_wins ?? 0,
        currentStreak: row?.current_streak ?? 0,
        maxStreak: row?.max_streak ?? 0,
    }
}

export function getHangulStats(): HangulStats {
    const row = findStreak('hangul')
    return {
        totalGames: row?.total_games ?? 0,
        totalWins: row?.total_wins ?? 0,
        currentStreak: row?.current_streak ?? 0,
        maxStreak: row?.max_streak ?? 0,
    }
}

export function getDailyProgress(): DailyProgress | null {
    const daily = overview?.daily
    if (!daily?.guesses?.length || daily.status === 'won' || daily.status === 'lost') return null
    const guesses: DailyProgress['guesses'] = ['empty', 'empty', 'empty', 'empty', 'empty', 'empty']
    daily.guesses.forEach((_, index) => {
        if (index < 6) guesses[index] = 'incorrect'
    })
    return {
        date: new Date().toDateString(),
        imageId: daily.daily_id,
        guesses,
    }
}

export function getDailyAttempts(): string[] {
    return overview?.daily?.guesses ?? []
}

export function getDailyAbsentLetters(): string[] {
    return overview?.daily?.absent_letters ?? []
}

function padGuesses(raw: unknown, count: number): Array<'correct' | 'incorrect' | 'empty'> {
    const list = Array.isArray(raw) ? raw : []
    return Array.from({ length: count }, (_, index) => {
        const value = list[index]
        return value === 'correct' || value === 'incorrect' ? value : 'empty'
    })
}

function playableIdol(idol: ActiveGame['idol'] | undefined) {
    return Boolean(idol && (idol.img_bucket || idol.hangul_name))
}

function issuedResume(game: ActiveGame): { idol: NonNullable<ActiveGame['idol']>; cursor: number } | null {
    if (game.last_outcome === 'lost') return null
    const queue = game.queue ?? []
    let cursor = game.queue_index ?? 0
    let idol = playableIdol(game.idol) ? game.idol : null
    if (!idol && playableIdol(queue[cursor]) && game.last_outcome !== 'won' && game.last_outcome !== 'lost') {
        idol = queue[cursor]
    }
    if (!idol && game.last_outcome === 'won' && playableIdol(queue[cursor + 1])) {
        cursor += 1
        idol = queue[cursor] ?? null
    }
    if (!idol || !playableIdol(idol)) return null
    return { idol, cursor }
}

export function getUnlimitedGame(difficulty: InfiniteDifficulty, mode: ImageMode): UnlimitedGameState | null {
    try {
        const game = overview?.active_games.find(
            (row) => row.mode === 'infinite' && row.difficulty === difficulty && row.image_mode === mode,
        )
        if (!game) return null
        const resumed = issuedResume(game)
        if (!resumed?.idol.group_category || !resumed.idol.base64_group) return null
        const idol = resumed.idol
        const queue = (game.queue ?? []).filter((row) => row != null && playableIdol(row))
        const max = difficulty === 'challenger' ? 3 : 6
        return {
            groupType: idol.group_type ?? '',
            imgBucket: idol.img_bucket ?? '',
            idolId: idol.id,
            groupCategory: idol.group_category,
            base64Group: idol.base64_group,
            base64Idol: idol.base64_idol,
            encodedIdolName: encodeIdolName(HIDDEN_IDOL_NAME),
            groupName: idol.group_name,
            zoomX: idol.zoom_x,
            zoomY: idol.zoom_y,
            difficulty,
            hintsRemaining: game.hints_remaining ?? undefined,
            skipsRemaining: game.skips_remaining ?? undefined,
            guesses: padGuesses(game.guesses, max),
            guessNames: Array.isArray(game.guess_text)
                ? game.guess_text.filter((name): name is string => typeof name === 'string')
                : [],
            savedAt: new Date().toISOString(),
            currentImageIndex: queue.length > 0 ? resumed.cursor + 1 : undefined,
            prefetchedImages: queue.length
                ? queue.map((row) => ({
                      id: row.id ?? 0,
                      name: row.name ?? '',
                      group_type: row.group_type ?? '',
                      img_bucket: row.img_bucket ?? '',
                      group_category: row.group_category,
                      base64_group: row.base64_group,
                      base64_idol: row.base64_idol,
                      group_name: row.group_name,
                      zoom_x: row.zoom_x,
                      zoom_y: row.zoom_y,
                  }))
                : undefined,
        }
    } catch (error) {
        console.error('getUnlimitedGame error:', error)
        return null
    }
}

function findInfiniteGame(difficulty: string, imageMode: string) {
    return overview?.active_games.find(
        (row) => row.mode === 'infinite' && row.difficulty === difficulty && row.image_mode === imageMode,
    )
}

const FOCUSED_VISUAL_SLOT_KEY = 'idol-guessr-visual-focused-slot'

let focusedVisualSlot: { difficulty: InfiniteDifficulty; imageMode: ImageMode } | null = null

function isFocusedVisualDifficulty(value: unknown): value is InfiniteDifficulty {
    return value === 'easy' || value === 'normal' || value === 'hard' || value === 'challenger'
}

function isFocusedVisualImageMode(value: unknown): value is ImageMode {
    return value === 'pixelated' || value === 'zoom'
}

function readStoredFocusedVisualSlot(): {
    difficulty: InfiniteDifficulty
    imageMode: ImageMode
} | null {
    if (typeof window === 'undefined') return null
    try {
        const raw = sessionStorage.getItem(FOCUSED_VISUAL_SLOT_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as { difficulty?: unknown; imageMode?: unknown }
        if (!isFocusedVisualDifficulty(parsed.difficulty) || !isFocusedVisualImageMode(parsed.imageMode)) {
            return null
        }
        return { difficulty: parsed.difficulty, imageMode: parsed.imageMode }
    } catch {
        return null
    }
}

function writeStoredFocusedVisualSlot(
    slot: { difficulty: InfiniteDifficulty; imageMode: ImageMode } | null,
) {
    if (typeof window === 'undefined') return
    try {
        if (!slot) {
            sessionStorage.removeItem(FOCUSED_VISUAL_SLOT_KEY)
            return
        }
        sessionStorage.setItem(FOCUSED_VISUAL_SLOT_KEY, JSON.stringify(slot))
    } catch {
        // Ignore quota or private-mode storage failures.
    }
}

export function setFocusedVisualSlot(
    slot: { difficulty: InfiniteDifficulty; imageMode: ImageMode } | null,
    persist = true,
) {
    focusedVisualSlot = slot
    if (persist) writeStoredFocusedVisualSlot(slot)
}

export function restoreFocusedVisualSlotFromSession() {
    if (typeof window === 'undefined') return
    const navigation = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined
    if (navigation?.type === 'reload') {
        const stored = readStoredFocusedVisualSlot()
        if (stored) focusedVisualSlot = stored
        return
    }
    focusedVisualSlot = null
    writeStoredFocusedVisualSlot(null)
}

let suppressVisualGameOver = false

export function setSuppressVisualGameOver(value: boolean) {
    suppressVisualGameOver = value
}

export function visualGameOverSuppressed() {
    return suppressVisualGameOver
}

export function getFocusedVisualSlot() {
    return focusedVisualSlot
}

function activeVisualSlot() {
    return focusedVisualSlot ?? getVisualResumeSlot()
}

let pushingVisualGroups = false

function serverVisualGroups(): string[] | null {
    const slot = activeVisualSlot()
    const focused = findInfiniteGame(slot.difficulty, slot.imageMode)
    if (focused && Array.isArray(focused.visual_groups)) {
        const parsed = parseNameList(focused.visual_groups)
        if (parsed.length > 0) return parsed
    }
    const nonempty = overview?.active_games.find(
        (row) => row.mode === 'infinite' && Array.isArray(row.visual_groups) && parseNameList(row.visual_groups).length > 0,
    )
    if (nonempty) return parseNameList(nonempty.visual_groups)
    if (focused && Array.isArray(focused.visual_groups)) return parseNameList(focused.visual_groups)
    return null
}

function syncVisualGroupsFromOverview() {
    const resolved = resolveVisualGroupsSync(serverVisualGroups(), loadVisualGroups(), visualGroupsKnown())
    rememberVisualGroups(resolved.known ? resolved.groups : null)
    if (resolved.pushLocal) void persistVisualGroups(resolved.groups)
}

export async function persistVisualGroups(groups: string[]) {
    if (pushingVisualGroups) return
    pushingVisualGroups = true
    try {
        const result = await setVisualGroups({
            groups,
            clear: groups.length === 0,
        })
        if (!result.error) confirmVisualGroups(groups)
    } finally {
        pushingVisualGroups = false
    }
}

export function getVisualResumeSlot(): { difficulty: InfiniteDifficulty; imageMode: ImageMode } {
    const profileDifficulty = overview?.profile.difficulty
    const profileImageMode = overview?.profile.image_mode
    const difficulty =
        profileDifficulty === 'easy' ||
        profileDifficulty === 'normal' ||
        profileDifficulty === 'hard' ||
        profileDifficulty === 'challenger'
            ? profileDifficulty
            : 'normal'
    const imageMode = profileImageMode === 'zoom' ? 'zoom' : 'pixelated'
    return pickVisualResumeSlot(overview?.active_games ?? [], difficulty, imageMode)
}

export function getSavedVisualGroups(
    difficulty?: InfiniteDifficulty,
    imageMode?: ImageMode,
): string[] | null {
    const slot = difficulty && imageMode ? { difficulty, imageMode } : activeVisualSlot()
    const game = findInfiniteGame(slot.difficulty, slot.imageMode)
    if (!game || !Array.isArray(game.visual_groups)) return null
    return parseNameList(game.visual_groups)
}

export function getSavedVisualFilters(
    difficulty?: InfiniteDifficulty,
    imageMode?: ImageMode,
): {
    group: 'boy-group' | 'girl-group' | 'both'
    gens: number[] | null
} {
    const slot = difficulty && imageMode ? { difficulty, imageMode } : activeVisualSlot()
    const game = findInfiniteGame(slot.difficulty, slot.imageMode)
    return {
        group: parseGroupFilter(game?.group_filter) ?? parseGroupFilter(overview?.profile.group_filter) ?? 'both',
        gens: parseGenList(game?.gen_filter) ?? parseGenList(overview?.profile.gen_filter),
    }
}

export function getUnfinishedVisualRuns(): UnfinishedVisualRun[] {
    return listUnfinishedVisualRuns(overview?.active_games ?? [], overview?.streaks ?? [])
}

export function visualSlotUnfinished(difficulty: InfiniteDifficulty, imageMode: ImageMode) {
    return getUnfinishedVisualRuns().some(
        (run) => run.difficulty === difficulty && run.imageMode === imageMode,
    )
}

export function getHangulSavedFilter(): 'boy-group' | 'girl-group' | 'both' {
    const game = overview?.active_games.find((row) => row.mode === 'hangul')
    return (
        parseGroupFilter(game?.group_filter) ??
        parseGroupFilter(overview?.profile.hangul_group_filter) ??
        'both'
    )
}

export function getEncoreSavedGame() {
    return overview?.active_games.find((row) => row.mode === 'encore' && row.difficulty === 'infinite') ?? null
}

export function getHangulGame(): HangulGameState | null {
    try {
        const game = overview?.active_games.find((row) => row.mode === 'hangul')
        if (!game) return null
        const resumed = issuedResume(game)
        if (!resumed?.idol.hangul_name) return null
        const idol = resumed.idol
        const queue = (game.queue ?? []).filter((row) => row != null && playableIdol(row))
        return {
            groupType: idol.group_type ?? '',
            imgBucket: idol.img_bucket ?? '',
            idolId: idol.id,
            groupCategory: idol.group_category,
            base64Group: idol.base64_group,
            base64Idol: idol.base64_idol,
            encodedIdolName: encodeIdolName(HIDDEN_IDOL_NAME),
            hangulName: resumed.idol.hangul_name,
            groupName: idol.group_name,
            skipsRemaining: game.skips_remaining ?? undefined,
            guesses: padGuesses(game.guesses, 3),
            savedAt: new Date().toISOString(),
            currentImageIndex: queue.length > 0 ? resumed.cursor + 1 : undefined,
            prefetchedImages: queue.length
                ? queue.map((row) => ({
                      id: row.id ?? 0,
                      name: row.name ?? '',
                      alt_name: undefined,
                      hangul_name: row.hangul_name ?? '',
                      group_type: row.group_type ?? '',
                      img_bucket: row.img_bucket ?? '',
                      group_category: row.group_category,
                      base64_group: row.base64_group,
                      base64_idol: row.base64_idol,
                      group_name: row.group_name,
                  }))
                : undefined,
        }
    } catch (error) {
        console.error('getHangulGame error:', error)
        return null
    }
}

function classicId(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value !== '' && !Number.isNaN(Number(value))) return Number(value)
    return null
}

export function getClassicGame(difficulty: 'daily' | 'infinite'): ClassicGame | null {
    const game = overview?.active_games.find(
        (row) => row.mode === 'classic' && row.difficulty === difficulty,
    )
    if (!game) return null
    const guesses = Array.isArray(game.guesses)
        ? game.guesses.filter(
              (row): row is ClassicFeedback =>
                  !!row && typeof row === 'object' && typeof (row as ClassicFeedback).name === 'string',
          )
        : []
    const status: ClassicStatus | null =
        game.status === 'in_progress' || game.status === 'won' || game.status === 'gave_up' ? game.status : null
    const groupFilter =
        game.group_filter === 'boy-group' || game.group_filter === 'girl-group' || game.group_filter === 'both'
            ? game.group_filter
            : 'both'
    return {
        guesses,
        status,
        groupFilter,
        genFilter: activeGenFilter(game.gen_filter),
        maxGuesses: classicMaxGuesses(game.max_guesses),
        dailyId: classicId(game.daily_id),
        answer: game.answer?.name ? game.answer : null,
        reuseFilters: game.reuse_filters === true,
    }
}

export function applyClassicGame(
    difficulty: 'daily' | 'infinite',
    patch: {
        guesses: ClassicFeedback[]
        status: ClassicStatus | null
        groupFilter?: ClassicGame['groupFilter']
        genFilter?: ClassicGame['genFilter']
        maxGuesses?: ClassicGame['maxGuesses']
        dailyId?: number | null
        answer?: ClassicAnswer | null
    },
) {
    if (!overview) return
    const index = overview.active_games.findIndex(
        (row) => row.mode === 'classic' && row.difficulty === difficulty,
    )
    const current = index >= 0 ? overview.active_games[index] : null
    const next: ActiveGame = {
        mode: 'classic',
        difficulty,
        image_mode: '',
        guesses: patch.guesses,
        guess_text: [],
        hints_remaining: null,
        skips_remaining: null,
        last_outcome: null,
        idol: null,
        status: patch.status,
        group_filter: patch.groupFilter === undefined ? (current?.group_filter ?? null) : patch.groupFilter,
        gen_filter: patch.genFilter === undefined ? (current?.gen_filter ?? null) : patch.genFilter,
        max_guesses: patch.maxGuesses === undefined ? (current?.max_guesses ?? null) : patch.maxGuesses,
        reuse_filters: current?.reuse_filters ?? null,
        daily_id: patch.dailyId === undefined ? classicId(current?.daily_id) : patch.dailyId,
        answer: patch.answer === undefined ? (current?.answer ?? null) : patch.answer,
    }
    if (index >= 0) overview.active_games[index] = next
    else overview.active_games = [...overview.active_games, next]
    emit()
}

export function noteClassicStreak(difficulty: 'daily' | 'infinite', streak: StreakRow | null) {
    if (!streak) return
    applyStreak({
        ...streak,
        mode: 'classic',
        difficulty,
        image_mode: '',
        win_guesses: streak.win_guesses ?? 0,
        imported_max_streak: streak.imported_max_streak ?? 0,
        leaderboard_eligible: streak.leaderboard_eligible ?? true,
        guess_distribution: streak.guess_distribution ?? {},
    })
    emit()
}

export function getEncoreStreak(difficulty: 'daily' | 'infinite'): StreakRow | null {
    return findStreak('encore', difficulty)
}

export function noteEncoreStreak(
    difficulty: 'daily' | 'infinite',
    streak: Omit<
        StreakRow,
        'mode' | 'difficulty' | 'image_mode' | 'imported_max_streak' | 'leaderboard_eligible'
    >,
) {
    applyStreak({
        ...streak,
        mode: 'encore',
        difficulty,
        image_mode: '',
        imported_max_streak: getEncoreStreak(difficulty)?.imported_max_streak ?? 0,
        leaderboard_eligible: true,
    })
    emit()
}

function applyStreak(streak: StreakRow | null) {
    if (!overview || !streak) return
    const index = overview.streaks.findIndex(
        (row) =>
            row.mode === streak.mode &&
            row.difficulty === streak.difficulty &&
            row.image_mode === streak.image_mode,
    )
    if (index >= 0) overview.streaks[index] = { ...overview.streaks[index], ...streak }
    else overview.streaks.push(streak)
}

function mapVerdict(data: Record<string, unknown>, mode: string, difficulty: string, imageMode: string): GuessVerdict {
    const streakRaw = data.streak as StreakRow | null
    const streak = streakRaw
        ? { ...streakRaw, mode, difficulty, image_mode: imageMode }
        : null
    applyStreak(streak)
    const absent = Array.isArray(data.absent_letters) ? (data.absent_letters as string[]) : []
    const guesses = Array.isArray(data.guesses) ? (data.guesses as string[]) : []
    return {
        correct: Boolean(data.correct),
        status: (data.status as GuessVerdict['status']) ?? 'in_progress',
        answer: typeof data.answer === 'string' && data.answer ? data.answer : null,
        absentLetters: absent,
        guessCount: Number(data.guess_count ?? guesses.length ?? 0),
        guesses,
        promptGuest: Boolean(data.prompt_guest),
        streak,
    }
}

async function refreshOverviewOnce() {
    const { data, error } = await supabase.rpc('get_my_overview')
    if (error) throw error
    overview = data as Overview
    if (overview?.profile) {
        overview.profile.badges = parsePlayerAwards(overview.profile.badges)
    }
    syncVisualGroupsFromOverview()
    applySettingsLocally(pendingSettings)
    ready = true
    emit()
    if (Object.keys(unverifiedSettings).length > 0) scheduleSettingsFlush()
    return overview
}

export function joinOverviewRefresh(): Promise<Overview | null> {
    if (!overviewRequest) {
        const request = refreshOverviewOnce().finally(() => {
            if (overviewRequest === request) overviewRequest = null
        })
        overviewRequest = request
    }
    return overviewRequest
}

export function refreshOverview(): Promise<Overview | null> {
    if (!overviewRequest) return joinOverviewRefresh()
    if (!queuedOverviewRequest) {
        queuedOverviewRequest = overviewRequest
            .catch(() => null)
            .then(() => {
                queuedOverviewRequest = null
                return joinOverviewRefresh()
            })
    }
    return queuedOverviewRequest
}

export async function prepareVisualNextIdol(
    difficulty: string,
    imageMode: string,
): Promise<{ queue: DailyImage[]; nextIndex: number } | null> {
    const { data, error } = await supabase.rpc('prepare_visual_next_idol', {
        p_difficulty: difficulty,
        p_image_mode: imageMode,
    })
    if (error) {
        console.error('prepare_visual_next_idol', error)
        return null
    }
    await refreshOverview().catch(() => undefined)
    const payload = (data && typeof data === 'object' ? data : {}) as {
        queue?: unknown
        queue_index?: unknown
        next_index?: unknown
    }
    const queue = Array.isArray(payload.queue)
        ? (payload.queue as DailyImage[]).filter((row) => row && (row.img_bucket || row.group_category))
        : []
    const nextIndex = Number.isInteger(payload.next_index)
        ? (payload.next_index as number)
        : Number(payload.queue_index ?? 0) + 1
    return { queue, nextIndex }
}

export async function judgeDailyGuess(guess: string, dailyId?: number): Promise<GuessVerdict | null> {
    const { data, error } = await supabase.rpc('submit_daily_guess', {
        p_guess: guess,
        p_daily_id: dailyId ?? null,
    })
    if (error || !data) {
        console.error('submit_daily_guess', error)
        return null
    }
    const verdict = mapVerdict(data as Record<string, unknown>, 'daily', '', '')
    if (overview?.daily) {
        overview.daily = {
            ...overview.daily,
            guesses: verdict.guesses,
            status: verdict.status,
            guess_count: verdict.guessCount,
            absent_letters: Array.from(new Set([...(overview.daily.absent_letters ?? []), ...verdict.absentLetters])),
            answer: verdict.answer ?? overview.daily.answer,
        }
    }
    if (verdict.promptGuest) window.dispatchEvent(new Event('idol-guessr-guest-prompt'))
    emit()
    return verdict
}

const focusedIssued = new Map<string, string>()
const focusBlocked = new Set<string>()

function focusSlot(pool: string, difficulty: string, imageMode: string) {
    return `${pool}\0${difficulty}\0${imageMode}`
}

function endedRunKey(mode: 'infinite' | 'hangul', difficulty = '', imageMode = '') {
    return mode === 'hangul'
        ? 'idol-guessr-ended:hangul'
        : `idol-guessr-ended:infinite:${difficulty}:${imageMode}`
}

export function markRunEnded(
    mode: 'infinite' | 'hangul',
    difficulty = '',
    imageMode = '',
    streak = 0,
) {
    if (typeof window === 'undefined') return
    const ended = Math.max(0, Math.floor(streak))
    window.localStorage.setItem(endedRunKey(mode, difficulty, imageMode), `s:${ended}`)
}

export function clearRunEnded(mode: 'infinite' | 'hangul', difficulty = '', imageMode = '') {
    if (typeof window === 'undefined') return
    window.localStorage.removeItem(endedRunKey(mode, difficulty, imageMode))
}

export function endedRunStreak(mode: 'infinite' | 'hangul', difficulty = '', imageMode = '') {
    if (typeof window === 'undefined') return 0
    const raw = window.localStorage.getItem(endedRunKey(mode, difficulty, imageMode))
    if (!raw?.startsWith('s:')) return 0
    const value = Number(raw.slice(2))
    return Number.isFinite(value) ? value : 0
}

function runEndedLocally(mode: 'infinite' | 'hangul', difficulty = '', imageMode = '') {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem(endedRunKey(mode, difficulty, imageMode)) != null
}

export function runAwaitingPlayAgain(
    mode: 'infinite' | 'hangul',
    difficulty = '',
    imageMode = '',
) {
    if (runEndedLocally(mode, difficulty, imageMode)) return true
    if (mode === 'hangul') {
        return overview?.active_games.find((row) => row.mode === 'hangul')?.last_outcome === 'lost'
    }
    return (
        overview?.active_games.find(
            (row) =>
                row.mode === 'infinite' &&
                row.difficulty === difficulty &&
                row.image_mode === imageMode,
        )?.last_outcome === 'lost'
    )
}

function issuedQueueAllows(
    pool: 'unlimited' | 'hangul',
    key: string,
    difficulty: string,
    imageMode: string,
) {
    if (!/^[0-9]+$/.test(key)) return true
    const requested = Number(key)
    const mode = pool === 'hangul' ? 'hangul' : 'infinite'
    const rowDifficulty = pool === 'hangul' ? '' : (difficulty ?? 'normal')
    const rowImageMode = pool === 'hangul' ? '' : (imageMode ?? 'pixelated')
    const game = overview?.active_games.find(
        (row) =>
            row.mode === mode &&
            row.difficulty === rowDifficulty &&
            row.image_mode === rowImageMode,
    )
    const ids = (game?.queue ?? [])
        .map((idol) => idol.id)
        .filter((id): id is number => typeof id === 'number' && id > 0)
    if (!game) return true
    const index = game.queue_index ?? 0
    const currentId = game.idol?.id && game.idol.id > 0 ? game.idol.id : null
    return issuedIdolAllowed(currentId, ids, index, requested)
}

export function readActiveRound(
    pool: 'unlimited' | 'hangul',
    difficulty = '',
    imageMode = '',
): ActiveRoundSnapshot | null {
    if (!overview) return null
    const mode = pool === 'hangul' ? 'hangul' : 'infinite'
    const rowDifficulty = pool === 'hangul' ? '' : difficulty || 'normal'
    const rowImageMode = pool === 'hangul' ? '' : imageMode || 'pixelated'
    const game = overview.active_games.find(
        (row) =>
            row.mode === mode &&
            row.difficulty === rowDifficulty &&
            row.image_mode === rowImageMode,
    )
    if (!game) return null
    const issuedCount = (game.queue ?? []).filter(
        (idol) => typeof idol.id === 'number' && idol.id > 0,
    ).length
    const currentId = game.idol?.id && game.idol.id > 0 ? game.idol.id : null
    return {
        lastOutcome: game.last_outcome,
        currentId,
        issuedCount,
    }
}

async function resyncIssuedRound() {
    await refreshOverview().catch(() => undefined)
}

export type FocusStatus = 'focused' | 'unbound' | 'finished' | 'rejected' | 'error'

export async function focusIssuedIdol(
    pool: 'unlimited' | 'hangul',
    imgBucket: string,
    difficulty = '',
    imageMode = '',
): Promise<FocusStatus> {
    if (!imgBucket) return 'error'
    const mode = pool === 'hangul' ? 'hangul' : 'infinite'
    if (runEndedLocally(mode, difficulty, imageMode)) return 'finished'
    const slot = focusSlot(pool, difficulty, imageMode)
    const blockKey = `${slot}\0${imgBucket}`
    if (focusBlocked.has(blockKey)) return 'finished'
    if (focusedIssued.get(slot) === imgBucket) return 'focused'
    if (!issuedQueueAllows(pool, imgBucket, difficulty, imageMode)) {
        await resyncIssuedRound()
        return 'rejected'
    }
    focusedIssued.set(slot, imgBucket)
    const { data, error } = await supabase.rpc('focus_issued_idol', {
        p_pool: pool,
        p_img_bucket: imgBucket,
        p_difficulty: difficulty,
        p_image_mode: imageMode,
    })
    if (!error) {
        const status =
            data && typeof data === 'object' && 'status' in data
                ? String((data as { status?: unknown }).status ?? '')
                : ''
        if (status === 'lost') {
            focusBlocked.add(blockKey)
            await resyncIssuedRound()
            return 'finished'
        }
        focusBlocked.delete(blockKey)
        return 'focused'
    }
    if (focusedIssued.get(slot) === imgBucket) focusedIssued.delete(slot)
    const message = String(error.message)
    if (message.includes('not_issued')) {
        await resyncIssuedRound()
        return 'unbound'
    }
    if (message.includes('round_in_progress') || message.includes('round_finished')) {
        focusBlocked.add(blockKey)
        return 'finished'
    }
    console.error('focus_issued_idol', error)
    return 'error'
}

let roundGuessActive = false

export type RoundGuessFailure = 'unbound' | 'finished' | 'rejected' | 'focus_error' | 'submit_error'

export type RoundGuessResult =
    | { ok: true; verdict: GuessVerdict }
    | { ok: false; reason: RoundGuessFailure }

function focusFailure(status: FocusStatus): RoundGuessFailure {
    if (status === 'unbound') return 'unbound'
    if (status === 'finished') return 'finished'
    if (status === 'rejected') return 'rejected'
    return 'focus_error'
}

export async function judgeRoundGuess(input: {
    pool: 'unlimited' | 'hangul'
    guess: string
    imgBucket?: string
    idolId?: number
    difficulty?: string
    imageMode?: string
}): Promise<RoundGuessResult> {
    const modeForStreak = input.pool === 'hangul' ? 'hangul' : 'infinite'
    const difficultyForStreak = input.pool === 'hangul' ? '' : input.difficulty ?? 'normal'
    const imageModeForStreak = input.pool === 'hangul' ? '' : input.imageMode ?? 'pixelated'
    if (roundGuessActive) return { ok: false, reason: 'focus_error' }
    roundGuessActive = true
    try {
        const streakBefore = findStreak(modeForStreak, difficultyForStreak, imageModeForStreak)?.current_streak ?? 0
        const focusKey =
            input.idolId && input.idolId > 0
                ? String(input.idolId)
                : input.imgBucket || ''
        if (focusKey) {
            const focused = await focusIssuedIdol(input.pool, focusKey, input.difficulty, input.imageMode)
            if (focused !== 'focused') return { ok: false, reason: focusFailure(focused) }
        }
        const { data, error } =
            input.pool === 'hangul'
                ? await supabase.rpc('submit_hangul_guess', { p_guess: input.guess })
                : await supabase.rpc('submit_infinite_guess', {
                      p_guess: input.guess,
                      p_difficulty: input.difficulty ?? 'normal',
                      p_image_mode: input.imageMode ?? 'pixelated',
                  })
        if (error || !data) {
            console.error('submit_round_guess', error)
            return { ok: false, reason: 'submit_error' }
        }
        const mode = input.pool === 'hangul' ? 'hangul' : 'infinite'
        const difficulty = input.pool === 'hangul' ? '' : input.difficulty ?? 'normal'
        const imageMode = input.pool === 'hangul' ? '' : input.imageMode ?? 'pixelated'
        const verdict = mapVerdict(data as Record<string, unknown>, mode, difficulty, imageMode)
        rememberRoundGuess(input.pool, difficulty, imageMode, input.guess, verdict.correct)
        if (verdict.status === 'lost') {
            markRunEnded(mode, difficulty, imageMode, streakBefore)
        }
        if (verdict.status === 'won' || verdict.status === 'lost') {
            await releaseRound(input.pool, difficulty, imageMode, verdict.status)
        }
        if (verdict.promptGuest) window.dispatchEvent(new Event('idol-guessr-guest-prompt'))
        emit()
        return { ok: true, verdict }
    } finally {
        roundGuessActive = false
    }
}

export async function consumeRoundSkip(pool: 'unlimited' | 'hangul', difficulty = '', imageMode = '') {
    const { data, error } = await supabase.rpc(
        pool === 'hangul' ? 'skip_hangul_round' : 'skip_infinite_round',
        pool === 'hangul' ? {} : { p_difficulty: difficulty, p_image_mode: imageMode },
    )
    if (error) {
        const message = String(error.message)
        if (!message.includes('no_skips') && !message.includes('no_active_round')) {
            console.error('skip round', error)
        }
        return null
    }
    return Number((data as { skips_remaining?: number })?.skips_remaining ?? 0)
}

export async function consumeRoundHint(pool: 'unlimited' | 'hangul', difficulty = '', imageMode = '') {
    if (pool === 'hangul') return null
    return revealInfiniteGroup(difficulty, imageMode)
}

function rememberRoundGuess(
    pool: 'unlimited' | 'hangul',
    difficulty: string,
    imageMode: string,
    guess: string,
    correct: boolean,
) {
    if (!overview) return
    const mode = pool === 'hangul' ? 'hangul' : 'infinite'
    const rowDifficulty = pool === 'hangul' ? '' : difficulty || 'normal'
    const rowImageMode = pool === 'hangul' ? '' : imageMode || 'pixelated'
    const index = overview.active_games.findIndex(
        (row) => row.mode === mode && row.difficulty === rowDifficulty && row.image_mode === rowImageMode,
    )
    if (index < 0) return
    const current = overview.active_games[index]
    const guessText = Array.isArray(current.guess_text) ? current.guess_text : []
    const statuses = Array.isArray(current.guesses)
        ? current.guesses.filter(
              (value): value is 'correct' | 'incorrect' | 'empty' =>
                  value === 'correct' || value === 'incorrect' || value === 'empty',
          )
        : []
    const active_games = overview.active_games.slice()
    active_games[index] = {
        ...current,
        guess_text: [...guessText, guess],
        guesses: [...statuses, correct ? 'correct' : 'incorrect'],
    }
    overview = { ...overview, active_games }
}

function applyLocalLoss(pool: 'unlimited' | 'hangul', difficulty: string, imageMode: string) {
    if (!overview) return
    const mode = pool === 'hangul' ? 'hangul' : 'infinite'
    const rowDifficulty = pool === 'hangul' ? '' : difficulty || 'normal'
    const rowImageMode = pool === 'hangul' ? '' : imageMode || 'pixelated'
    const index = overview.active_games.findIndex(
        (row) => row.mode === mode && row.difficulty === rowDifficulty && row.image_mode === rowImageMode,
    )
    if (index < 0) return
    const current = overview.active_games[index]
    const active_games = overview.active_games.slice()
    active_games[index] = {
        ...current,
        guesses: [],
        guess_text: [],
        last_outcome: 'lost',
        queue: [],
        queue_index: 0,
        idol: null,
    }
    overview = { ...overview, active_games }
    emit()
}

export type GiveUpVisualResult = {
    endedStreak: number
    answer: string
}

export async function giveUpVisualRound(
    difficulty: InfiniteDifficulty,
    imageMode: ImageMode,
    idolId?: number,
): Promise<GiveUpVisualResult> {
    const streakBefore = findStreak('infinite', difficulty, imageMode)?.current_streak ?? 0
    const { data, error } = await supabase.rpc('give_up_visual_round', {
        p_difficulty: difficulty,
        p_image_mode: imageMode,
        ...(idolId && idolId > 0 ? { p_idol_id: idolId } : {}),
    })
    if (error) {
        console.error('give_up_visual_round', error)
        throw new Error(error.message || 'Could not end this run')
    }
    const payload = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
    if (!payload || payload.ok !== true) {
        throw new Error('Could not end this run')
    }
    const ended =
        typeof payload.ended_streak === 'number' && Number.isFinite(payload.ended_streak)
            ? payload.ended_streak
            : streakBefore
    const answer =
        typeof payload.answer === 'string' ? visibleIdolName(payload.answer).toUpperCase() : ''
    markRunEnded('infinite', difficulty, imageMode, ended)
    applyLocalLoss('unlimited', difficulty, imageMode)
    await refreshOverview().catch(() => undefined)
    return { endedStreak: ended, answer }
}

export async function releaseRound(
    pool: 'unlimited' | 'hangul',
    difficulty = '',
    imageMode = '',
    outcome?: 'won' | 'lost',
) {
    const slot = focusSlot(pool, difficulty, imageMode)
    focusedIssued.delete(slot)
    for (const key of focusBlocked) {
        if (key.startsWith(`${slot}\0`)) focusBlocked.delete(key)
    }
    const { data, error } = await supabase.rpc('release_round', {
        p_pool: pool,
        p_difficulty: difficulty,
        p_image_mode: imageMode,
    })
    if (error) {
        console.error('release_round', error)
        return false
    }
    const released = Boolean(data && typeof data === 'object' && (data as { ok?: boolean }).ok)
    if (released && outcome === 'lost') applyLocalLoss(pool, difficulty, imageMode)
    return released
}

type SettingsPatch = Record<string, unknown>

const SETTINGS_FLUSH_MS = 150
let pendingSettings: SettingsPatch = {}
let unverifiedSettings: SettingsPatch = {}
let settingsTimer: ReturnType<typeof setTimeout> | null = null

function sameValue(a: unknown, b: unknown) {
    return JSON.stringify(a) === JSON.stringify(b)
}

function mergeSettings(target: SettingsPatch, patch: SettingsPatch): SettingsPatch {
    const next = { ...target, ...patch }
    if (patch.seen_notices && typeof patch.seen_notices === 'object') {
        next.seen_notices = {
            ...((target.seen_notices as Record<string, unknown> | undefined) ?? {}),
            ...(patch.seen_notices as Record<string, unknown>),
        }
    }
    return next
}

function changedSettings(patch: SettingsPatch): SettingsPatch {
    const profile = overview?.profile as unknown as Record<string, unknown> | undefined
    if (!profile) return patch
    const changes: SettingsPatch = {}
    for (const [key, value] of Object.entries(patch)) {
        if (key === 'seen_notices' && value && typeof value === 'object') {
            const current = (profile.seen_notices as Record<string, unknown> | null) ?? {}
            const notices = Object.fromEntries(
                Object.entries(value as Record<string, unknown>).filter(([name, seen]) => !sameValue(current[name], seen)),
            )
            if (Object.keys(notices).length > 0) changes.seen_notices = notices
        } else if (!sameValue(profile[key], value)) {
            changes[key] = value
        }
    }
    return changes
}

function applySettingsLocally(patch: SettingsPatch) {
    if (!overview) return
    overview = {
        ...overview,
        profile: mergeSettings(overview.profile as unknown as SettingsPatch, patch) as unknown as PlayerProfile,
    }
}

function scheduleSettingsFlush() {
    if (settingsTimer) return
    settingsTimer = setTimeout(() => {
        settingsTimer = null
        void flushSettings()
    }, SETTINGS_FLUSH_MS)
}

async function flushSettings() {
    if (!overview) return
    if (Object.keys(unverifiedSettings).length > 0) {
        const changes = changedSettings(unverifiedSettings)
        unverifiedSettings = {}
        applySettingsLocally(changes)
        pendingSettings = mergeSettings(pendingSettings, changes)
    }
    const patch = pendingSettings
    pendingSettings = {}
    if (Object.keys(patch).length === 0) return

    const { data, error } = await supabase.rpc('update_my_settings', { p_patch: patch })
    if (error) {
        console.error('update_my_settings', error)
        await refreshOverview().catch(() => undefined)
        return
    }
    const result = data as Partial<Overview> | null
    if (result?.streaks) {
        overview = result as Overview
    } else if (result?.profile && overview) {
        overview = { ...overview, profile: result.profile }
    }
    applySettingsLocally(pendingSettings)
    emit()
}

export async function flushPlayerSettingsNow() {
    if (settingsTimer) {
        clearTimeout(settingsTimer)
        settingsTimer = null
    }
    await flushSettings()
}

function rememberIssuedRound(
    pool: 'unlimited' | 'hangul',
    difficulty: string,
    imageMode: string,
    images: Array<DailyImage | HangulImage>,
) {
    const first = images[0]
    if (!overview || !first || (!first.img_bucket && !first.hangul_name)) return
    const hangul = pool === 'hangul'
    const mode = hangul ? 'hangul' : 'infinite'
    const rowDifficulty = hangul ? '' : difficulty || 'normal'
    const rowImageMode = hangul ? '' : imageMode || 'pixelated'
    const limits = hangul
        ? { hints: 0, skips: 3 }
        : rowDifficulty === 'easy'
          ? { hints: 3, skips: 3 }
          : rowDifficulty === 'normal'
            ? { hints: 1, skips: 1 }
            : { hints: 0, skips: 0 }
    const game: ActiveGame = {
        mode,
        difficulty: rowDifficulty,
        image_mode: rowImageMode,
        guesses: [],
        guess_text: [],
        hints_remaining: limits.hints,
        skips_remaining: limits.skips,
        last_outcome: null,
        queue: images,
        queue_index: 0,
        idol: first,
    }
    const active_games = overview.active_games.filter(
        (row) => !(row.mode === mode && row.difficulty === rowDifficulty && row.image_mode === rowImageMode),
    )
    overview = { ...overview, active_games: [...active_games, game] }
    emit()
}

export async function takeUnlimitedImages(
    count: number,
    groupFilter: 'boy-group' | 'girl-group' | null | undefined,
    genFilter: number[] | undefined,
    difficulty: InfiniteDifficulty | string,
    imageMode: ImageMode | string,
    bind: boolean,
) {
    const batch = await getMultipleRandomUnlimitedImages(count, groupFilter, genFilter, {
        difficulty,
        imageMode,
        bind,
    })
    if (bind && batch.images.length > 0) {
        rememberIssuedRound('unlimited', difficulty, imageMode, batch.images)
        void refreshOverview().catch(() => undefined)
    }
    return batch
}

export async function takeHangulImages(
    count: number,
    groupFilter?: 'boy-group' | 'girl-group' | null,
    bind = false,
) {
    const images = await getMultipleRandomHangulImages(count, groupFilter, bind)
    if (bind && images.length > 0) {
        rememberIssuedRound('hangul', '', '', images)
        void refreshOverview().catch(() => undefined)
    }
    return images
}

// Settings are written from many mount effects. Skip values the profile already
// has and batch the rest into a single update_my_settings call.
export async function savePlayerSettings(patch: SettingsPatch) {
    if (Object.keys(patch).length === 0) return
    if (!overview) return
    const changes = changedSettings(patch)
    if (Object.keys(changes).length === 0) return
    applySettingsLocally(changes)
    pendingSettings = mergeSettings(pendingSettings, changes)
    scheduleSettingsFlush()
}

const NICKNAME_ERRORS: Record<string, string> = {
    nickname_blocked: "That nickname isn't allowed.",
}

export async function saveNickname(nickname: string) {
    const response = await fetch('/api/profile/nickname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname }),
    })
    if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null
        const code = body?.error ?? 'nickname_failed'
        throw new Error(NICKNAME_ERRORS[code] ?? code)
    }
    return refreshOverview()
}

export async function fetchLeaderboard(
    mode: string,
    difficulty = '',
    imageMode = '',
    offset = 0,
    search = ''
) {
    const { data, error } = await supabase.rpc('get_leaderboard', {
        p_mode: mode,
        p_difficulty: difficulty,
        p_image_mode: imageMode,
        p_limit: 50,
        p_offset: offset,
        p_search: search,
    })
    if (error) throw error
    return data as {
        rows: Array<{
            rank: number
            user_id?: string | null
            nickname: string
            avatar_url: string | null
            badges?: unknown
            max_streak: number
            avg_guesses: number | null
            points: number | null
            is_me: boolean
        }>
        total: number
        me: {
            rank: number | null
            nickname: string | null
            max_streak: number
            avg_guesses: number | null
            points: number | null
            eligible: boolean
            is_anonymous: boolean
        } | null
    }
}

function authRedirect() {
    return `${window.location.origin}/auth/callback`
}

async function stashGuestMerge() {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user?.is_anonymous) return
    const { data: code } = await supabase.rpc('prepare_guest_merge')
    if (typeof code === 'string' && code) {
        document.cookie = `ig_merge_code=${code}; path=/; max-age=900; samesite=lax`
    }
}

function emailTaken(error: { message: string; code?: string }) {
    if (error.code === 'email_exists' || error.code === 'user_already_exists') {
        return true
    }
    return /already (been )?registered|already exists/i.test(error.message)
}

// Sign in to the Google account itself. Linking it onto the current guest
// fails with identity_already_exists when that Google account already belongs
// to the real user, which is what happens after logout.
export async function signInWithGoogle() {
    await stashGuestMerge()
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirect() },
    })
    if (error) throw error
}

export async function signInWithEmail(email: string): Promise<'sent' | 'signed-in'> {
    const redirectTo = authRedirect()
    const normalized = email.trim().toLowerCase()
    const { data: userData } = await supabase.auth.getUser()

    if (userData.user?.is_anonymous) {
        const linked = await supabase.auth.updateUser(
            { email: normalized },
            { emailRedirectTo: redirectTo },
        )
        if (!linked.error) {
            const user = linked.data.user
            if (user && user.is_anonymous === false && user.email_confirmed_at) {
                await refreshOverview()
                return 'signed-in'
            }
            return 'sent'
        }
        if (!emailTaken(linked.error)) throw linked.error
    }

    await stashGuestMerge()
    const { error } = await supabase.auth.signInWithOtp({
        email: normalized,
        options: {
            emailRedirectTo: redirectTo,
            shouldCreateUser: true,
        },
    })
    if (error) throw error
    return 'sent'
}

export async function signOutToGuest() {
    clearBrowserSession()
    await supabase.auth.signOut()
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
    await refreshOverview()
}

const LEGACY_BACKUP_PREFIX = 'idol-guessr-backup-'
const LEGACY_BACKUP_AT_KEY = 'idol-guessr-backup-saved-at'
const LEGACY_BACKUP_TTL_MS = 30 * 24 * 60 * 60 * 1000

function readJson<T>(key: string): T | null {
    try {
        const raw = localStorage.getItem(key)
        return raw ? (JSON.parse(raw) as T) : null
    } catch {
        return null
    }
}

function isLegacyImportKey(key: string) {
    return (
        key.startsWith('idol-guessr-') &&
        !key.startsWith(LEGACY_BACKUP_PREFIX) &&
        key !== 'idol-guessr-theme' &&
        key !== 'idol-guessr-colorblind' &&
        key !== 'idol-guessr-attribute-icons'
    )
}

function pruneExpiredLegacyBackups() {
    const savedAt = Number(localStorage.getItem(LEGACY_BACKUP_AT_KEY))
    if (!Number.isFinite(savedAt) || savedAt <= 0) return
    if (Date.now() - savedAt < LEGACY_BACKUP_TTL_MS) return
    Object.keys(localStorage)
        .filter((key) => key.startsWith(LEGACY_BACKUP_PREFIX))
        .forEach((key) => localStorage.removeItem(key))
}

// Copies each key to idol-guessr-backup-<key> before removing it. If copying
// fails, the originals stay so a full localStorage does not wipe the streaks.
function archiveLegacyKeys(keys: string[]) {
    const copies: Array<[string, string]> = []
    for (const key of keys) {
        const value = localStorage.getItem(key)
        if (value !== null) copies.push([key, value])
    }
    if (copies.length === 0) return
    const written: string[] = []
    try {
        for (const [key, value] of copies) {
            const backupKey = `${LEGACY_BACKUP_PREFIX}${key}`
            localStorage.setItem(backupKey, value)
            written.push(backupKey)
        }
        localStorage.setItem(LEGACY_BACKUP_AT_KEY, String(Date.now()))
    } catch (error) {
        written.forEach((key) => localStorage.removeItem(key))
        throw error
    }
    for (const [key] of copies) localStorage.removeItem(key)
}

export async function importLegacyProgress() {
    if (typeof window === 'undefined') return
    pruneExpiredLegacyBackups()
    if (overview?.profile.legacy_imported_at) return
    const keys = Object.keys(localStorage).filter(isLegacyImportKey)
    if (keys.length === 0) {
        const { error } = await supabase.rpc('import_legacy_progress', { p_payload: {} })
        if (error) {
            console.error('import_legacy_progress', error)
            return
        }
        await refreshOverview()
        return
    }

    const difficulties: InfiniteDifficulty[] = ['easy', 'normal', 'hard', 'challenger']
    const modes: ImageMode[] = ['pixelated', 'zoom']
    const unlimited = []
    for (const difficulty of difficulties) {
        for (const imageMode of modes) {
            const statsKey =
                (difficulty === 'normal' ? 'idol-guessr-unlimited-stats' : `idol-guessr-unlimited-stats-${difficulty}`) +
                (imageMode === 'zoom' ? '-zoom' : '')
            const stateKey =
                (difficulty === 'normal'
                    ? 'idol-guessr-unlimited-game-state'
                    : `idol-guessr-unlimited-game-state-${difficulty}`) + (imageMode === 'zoom' ? '-zoom' : '')
            const stats = readJson(statsKey)
            const game = readJson(stateKey)
            if (stats || game) unlimited.push({ difficulty, image_mode: imageMode, stats, game })
        }
    }

    const today = new Date().toDateString()
    const dailyStats = readJson<{ dailyCompletions?: Record<string, { won?: boolean }> }>('idol-guessr-stats')
    const payload = {
        settings: {
            input_mode: localStorage.getItem('idol-guessr-input-mode') === 'text' ? 'text' : 'keyboard',
            theme: localStorage.getItem('idol-guessr-theme') ?? 'system',
            difficulty: localStorage.getItem('idol-guessr-difficulty') ?? 'normal',
            image_mode: localStorage.getItem('idol-guessr-image-mode') ?? 'pixelated',
            group_filter: localStorage.getItem('idol-guessr-group-filter') ?? 'both',
            gen_filter: readJson('idol-guessr-gen-filter') ?? [2, 3, 4, 5],
            hangul_group_filter: localStorage.getItem('idol-guessr-hangul-group-filter') ?? 'both',
            game_mode: localStorage.getItem('idol-guessr-game-mode') ?? 'daily',
            seen_notices: {
                welcome: Boolean(localStorage.getItem('idol-guessr-has-visited')),
                zoomed: Boolean(localStorage.getItem('idol-guessr-zoomed-mode-notice-seen')),
            },
        },
        daily: {
            stats: dailyStats,
            attempts: readJson(`idol-guessr-guess-attempts-${today}`) ?? [],
            completion: dailyStats?.dailyCompletions?.[today] ?? null,
        },
        unlimited,
        hangul: {
            stats: readJson('idol-guessr-hangul-stats'),
            game: readJson('idol-guessr-hangul-game-state'),
        },
        feedback_tickets: readJson('idol-guessr-feedback-tickets') ?? [],
    }

    const { error } = await supabase.rpc('import_legacy_progress', { p_payload: payload })
    if (error) {
        console.error('import_legacy_progress', error)
        return
    }
    try {
        archiveLegacyKeys(keys)
    } catch (archiveError) {
        console.error('import_legacy_progress backup', archiveError)
    }
    await refreshOverview()
}
