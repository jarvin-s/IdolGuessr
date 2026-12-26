'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/auth/AuthProvider'
import LeaderboardList from '@/components/leaderboard/LeaderboardList'
import StagePodium from '@/components/leaderboard/StagePodium'
import YouStrip from '@/components/leaderboard/YouStrip'
import {
    gapLine,
    matchesQuery,
    type ChartCopy,
    type ChartRow,
} from '@/components/leaderboard/chart'
import { maleoTrials, proximaNovaBold } from '@/components/leaderboard/fonts'
import BetaTag from '@/components/ui/BetaTag'
import { fetchLeaderboard } from '@/lib/player'
import { fetchDuelLeaderboard, fetchPartyLeaderboard } from '@/lib/duels/api'
import { isEncoreModeEnabled } from '@/lib/music'
import { getRankedLeaderboard } from '@/lib/ranked/api'
import type { DuelLeaderboardMe, DuelLeaderboardRow } from '@/lib/duels/types'
import type {
    RankedLeaderboardMe,
    RankedLeaderboardRow,
} from '@/lib/ranked/types'
import {
    DIFFICULTIES,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'

const TABS = [
    { id: 'visual', label: 'Visual' },
    { id: 'hangul', label: 'Hangul' },
    { id: 'classic', label: 'Classic' },
    { id: 'encore', label: 'Encore' },
    { id: 'duels', label: 'Duels' },
    { id: 'party', label: 'Party' },
] as const

const DUEL_BOARDS = [
    { id: 'unranked', label: 'Unranked' },
    { id: 'ranked', label: 'Ranked' },
] as const

const CLASSIC_LISTS = [
    { id: 'daily', label: 'Daily' },
    { id: 'infinite', label: 'Infinite' },
] as const

const VISUAL_LISTS = CLASSIC_LISTS
const ENCORE_LISTS = CLASSIC_LISTS

type Tab = (typeof TABS)[number]['id']

type LeaderboardRow = {
    rank: number
    nickname: string
    avatar_url?: string | null
    max_streak: number
    avg_guesses?: number | null
    points?: number | null
    is_me: boolean
}

function averageLabel(value: number | null | undefined) {
    if (value == null || Number.isNaN(value)) return null
    return value.toFixed(1)
}

const PAGE_SIZE = 50

const IMAGE_MODES: ImageMode[] = ['pixelated', 'zoom']

function percent(rate: number) {
    return `${Math.round(rate * 100)}%`
}

function chipClass(selected: boolean) {
    return `cursor-pointer rounded-full border px-3 py-1.5 text-[13px] whitespace-nowrap transition-colors ${
        selected
            ? 'border-pink-700 bg-pink-700 text-white'
            : 'border-zinc-200 bg-zinc-100 text-zinc-500 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#18181b] dark:text-zinc-400 dark:hover:border-zinc-600'
    }`
}

function tabClass(selected: boolean) {
    return `cursor-pointer rounded-full px-2.5 py-2 text-sm whitespace-nowrap transition-colors sm:flex-1 sm:px-2.5 ${
        selected
            ? 'bg-pink-700 text-white'
            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
    }`
}

function streakRows(
    rows: LeaderboardRow[],
    showAverage: boolean,
    showPoints: boolean
): ChartRow[] {
    return rows.map((row) => {
        const avg = showAverage ? averageLabel(row.avg_guesses) : null
        const points =
            showPoints && row.points != null ? `${row.points} pts` : null
        return {
            rank: row.rank,
            nickname: row.nickname,
            avatar_url: row.avatar_url ?? null,
            is_me: row.is_me,
            metric: String(row.max_streak),
            metricValue: row.max_streak,
            detail: avg ?? points ?? '',
        }
    })
}

function duelRows(rows: DuelLeaderboardRow[], party: boolean): ChartRow[] {
    return rows.map((row) => ({
        rank: row.rank,
        nickname: row.nickname,
        avatar_url: row.avatar_url,
        is_me: row.is_me,
        metric: percent(row.win_rate),
        metricValue: Math.round(row.win_rate * 100),
        detail: party
            ? `${row.matches} · ${row.wins}`
            : `${row.wins}–${row.losses}`,
    }))
}

function rankedChartRows(rows: RankedLeaderboardRow[]): ChartRow[] {
    return rows.map((row) => ({
        rank: row.position,
        nickname: row.nickname ?? 'Player',
        avatar_url: row.avatar_url,
        is_me: row.is_me,
        metric: String(row.rating),
        metricValue: row.rating,
        detail: `${row.wins}–${row.losses}`,
        rating: row.rating,
    }))
}

function copyFor(options: {
    tab: Tab
    duelBoard: (typeof DUEL_BOARDS)[number]['id']
    visualList: (typeof VISUAL_LISTS)[number]['id']
    showEncorePoints: boolean
}): ChartCopy {
    const { tab, duelBoard, visualList, showEncorePoints } = options
    if (tab === 'classic') {
        return {
            subtitle:
                'Highest streak. Equal streaks go to the lower average guesses. Guests and accounts without a nickname are left off.',
            unit: 'STREAK',
            metricHead: 'Streak',
            detailHead: 'Avg guesses',
            empty: 'No ranked streaks yet.',
        }
    }
    if (tab === 'encore') {
        return {
            subtitle: showEncorePoints
                ? 'Highest streak. Equal streaks go to the higher points. Guests and accounts without a nickname are left off.'
                : 'Highest streak. Guests and accounts without a nickname are left off.',
            unit: 'STREAK',
            metricHead: 'Streak',
            detailHead: showEncorePoints ? 'Points' : '',
            empty: 'No ranked streaks yet.',
        }
    }
    if (tab === 'duels' && duelBoard === 'ranked') {
        return {
            subtitle: 'Rating after 5 placement games.',
            unit: 'RATING',
            metricHead: 'Rating',
            detailHead: 'Record',
            empty: 'No ranked players yet.',
        }
    }
    if (tab === 'duels') {
        return {
            subtitle:
                'Win rate after at least 10 duels. Guests and accounts without a nickname are left off.',
            unit: 'WIN RATE',
            metricHead: 'Win rate',
            detailHead: 'W–L',
            empty: 'No unranked duels yet.',
        }
    }
    if (tab === 'party') {
        return {
            subtitle:
                'Win rate after at least 10 party games. Guests and accounts without a nickname are left off.',
            unit: 'WIN RATE',
            metricHead: 'Win rate',
            detailHead: 'Games · wins',
            empty: 'No party games yet.',
        }
    }
    if (tab === 'visual' && visualList === 'infinite') {
        return {
            subtitle:
                'Highest streak. Guests and accounts without a nickname are left off.',
            unit: 'STREAK',
            metricHead: 'Streak',
            detailHead: '',
            empty: 'No ranked streaks yet.',
        }
    }
    return {
        subtitle:
            'Highest streak. Guests and accounts without a nickname are left off.',
        unit: 'STREAK',
        metricHead: 'Streak',
        detailHead: '',
        empty: 'No ranked streaks yet.',
    }
}

function nicknamePrompt(isGuest: boolean, isAnonymous?: boolean): ReactNode {
    return (
        <>
            {isAnonymous || isGuest ? 'Sign in, then choose' : 'Choose'} a
            nickname on your{' '}
            <Link href='/profile' className='font-semibold underline'>
                profile page
            </Link>{' '}
            and you will show up on the leaderboard.
        </>
    )
}

export default function LeaderboardPage() {
    const { profile, isGuest } = useAuth()
    const needsNickname = !profile?.nickname?.trim()
    const [tab, setTab] = useState<Tab>('visual')
    const [duelBoard, setDuelBoard] =
        useState<(typeof DUEL_BOARDS)[number]['id']>('unranked')
    const [duelRowsState, setDuelRows] = useState<DuelLeaderboardRow[]>([])
    const [duelMe, setDuelMe] = useState<DuelLeaderboardMe | null>(null)
    const [partyRowsState, setPartyRows] = useState<DuelLeaderboardRow[]>([])
    const [partyMe, setPartyMe] = useState<DuelLeaderboardMe | null>(null)
    const [rankedRows, setRankedRows] = useState<RankedLeaderboardRow[]>([])
    const [rankedMe, setRankedMe] = useState<RankedLeaderboardMe | null>(null)
    const [visualList, setVisualList] =
        useState<(typeof VISUAL_LISTS)[number]['id']>('daily')
    const [classicList, setClassicList] =
        useState<(typeof CLASSIC_LISTS)[number]['id']>('daily')
    const [encoreList, setEncoreList] =
        useState<(typeof ENCORE_LISTS)[number]['id']>('daily')
    const encoreEnabled = isEncoreModeEnabled()
    const visibleTabs = TABS.filter(
        (item) => item.id !== 'encore' || encoreEnabled
    )
    const showEncorePoints = tab === 'encore' && encoreList === 'infinite'
    const [difficulty, setDifficulty] = useState<InfiniteDifficulty>('normal')
    const [imageMode, setImageMode] = useState<ImageMode>('pixelated')
    const [page, setPage] = useState(0)
    const [total, setTotal] = useState(0)
    const [rows, setRows] = useState<LeaderboardRow[]>([])
    const [me, setMe] = useState<{
        rank: number | null
        nickname: string | null
        max_streak: number
        avg_guesses: number | null
        points: number | null
        eligible: boolean
        is_anonymous: boolean
    } | null>(null)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(true)
    const [query, setQuery] = useState('')
    const [debouncedQuery, setDebouncedQuery] = useState('')

    useEffect(() => {
        const requested = new URLSearchParams(window.location.search).get('tab')
        if (requested === 'party') {
            setTab('party')
            return
        }
        if (requested === 'duels' || requested === 'ranked') {
            setTab('duels')
            setDuelBoard(requested === 'ranked' ? 'ranked' : 'unranked')
            return
        }
        if (requested === 'visual' || requested === 'daily') {
            setTab('visual')
            setVisualList('daily')
            return
        }
        if (requested === 'infinite') {
            setTab('visual')
            setVisualList('infinite')
        }
    }, [])

    useEffect(() => {
        const handle = window.setTimeout(() => {
            setDebouncedQuery(query.trim())
        }, 250)
        return () => window.clearTimeout(handle)
    }, [query])

    useEffect(() => {
        let cancelled = false
        const load = async () => {
            setLoading(true)
            try {
                if (tab === 'party') {
                    const data = await fetchPartyLeaderboard(PAGE_SIZE, 10)
                    if (cancelled) return
                    setPartyRows(data.rows ?? [])
                    setPartyMe(data.me)
                    setDuelRows([])
                    setDuelMe(null)
                    setRankedRows([])
                    setRankedMe(null)
                    setRows([])
                    setMe(null)
                    setError('')
                    return
                }
                if (tab === 'duels' && duelBoard === 'unranked') {
                    const data = await fetchDuelLeaderboard(PAGE_SIZE, 10)
                    if (cancelled) return
                    setDuelRows(data.rows ?? [])
                    setDuelMe(data.me)
                    setRankedRows([])
                    setRankedMe(null)
                    setPartyRows([])
                    setPartyMe(null)
                    setRows([])
                    setMe(null)
                    setTotal(0)
                    setError('')
                    return
                }
                if (tab === 'duels' && duelBoard === 'ranked') {
                    const data = await getRankedLeaderboard(PAGE_SIZE, 0)
                    if (cancelled) return
                    setRankedRows(data.rows ?? [])
                    setRankedMe(data.me)
                    setDuelRows([])
                    setDuelMe(null)
                    setPartyRows([])
                    setPartyMe(null)
                    setRows([])
                    setMe(null)
                    setTotal(0)
                    setError('')
                    return
                }
                const board = tab === 'visual' ? visualList : tab
                const searchingBoard = debouncedQuery.length > 0
                const data = await fetchLeaderboard(
                    board,
                    board === 'infinite'
                        ? difficulty
                        : tab === 'classic'
                          ? classicList
                          : tab === 'encore'
                            ? encoreList
                            : '',
                    board === 'infinite' ? imageMode : '',
                    searchingBoard ? 0 : page * PAGE_SIZE,
                    searchingBoard ? debouncedQuery : ''
                )
                if (cancelled) return
                setRows(data.rows ?? [])
                setTotal(data.total ?? data.rows?.length ?? 0)
                setMe(data.me)
                setPartyRows([])
                setPartyMe(null)
                setDuelRows([])
                setDuelMe(null)
                setRankedRows([])
                setRankedMe(null)
                setError('')
            } catch (err) {
                if (!cancelled)
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Could not load the leaderboard.'
                    )
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        void load()
        return () => {
            cancelled = true
        }
    }, [
        tab,
        duelBoard,
        difficulty,
        imageMode,
        visualList,
        classicList,
        encoreList,
        page,
        debouncedQuery,
    ])

    const copy = copyFor({
        tab,
        duelBoard,
        visualList,
        showEncorePoints,
    })

    const chartRows = useMemo(() => {
        if (tab === 'party') return duelRows(partyRowsState, true)
        if (tab === 'duels' && duelBoard === 'unranked')
            return duelRows(duelRowsState, false)
        if (tab === 'duels') return rankedChartRows(rankedRows)
        return streakRows(rows, tab === 'classic', showEncorePoints)
    }, [
        tab,
        duelBoard,
        partyRowsState,
        duelRowsState,
        rankedRows,
        rows,
        showEncorePoints,
    ])

    const searching = query.trim().length > 0
    const visibleRows = searching
        ? chartRows.filter((row) => matchesQuery(row, query))
        : page === 0
          ? chartRows.filter((row) => row.rank > 3)
          : chartRows

    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
    const rangeStart = total === 0 ? 0 : page * PAGE_SIZE + 1
    const rangeEnd = Math.min(total, (page + 1) * PAGE_SIZE)
    const showPager =
        tab !== 'duels' && tab !== 'party' && total > PAGE_SIZE && !searching

    const you = (() => {
        if (tab === 'party' && partyMe) {
            if (!partyMe.eligible) {
                return {
                    ranked: false,
                    rank: null as number | null,
                    nickname: partyMe.nickname,
                    metric: undefined as string | undefined,
                    line: nicknamePrompt(isGuest),
                }
            }
            if (partyMe.matches_needed > 0) {
                return {
                    ranked: false,
                    rank: null,
                    nickname: partyMe.nickname,
                    metric: undefined,
                    line: `Play ${partyMe.matches_needed} more party games to qualify.`,
                }
            }
            if (!partyMe.rank) return null
            const ahead =
                chartRows.find((row) => row.rank === partyMe.rank! - 1) ?? null
            return {
                ranked: true,
                rank: partyMe.rank,
                nickname: partyMe.nickname,
                metric: percent(partyMe.win_rate),
                line: gapLine({
                    meRank: partyMe.rank,
                    meValue: Math.round(partyMe.win_rate * 100),
                    ahead,
                    unit: copy.unit,
                }),
            }
        }
        if (tab === 'duels' && duelBoard === 'unranked' && duelMe) {
            if (!duelMe.eligible) {
                return {
                    ranked: false,
                    rank: null as number | null,
                    nickname: duelMe.nickname,
                    metric: undefined as string | undefined,
                    line: nicknamePrompt(isGuest),
                }
            }
            if (duelMe.matches_needed > 0) {
                return {
                    ranked: false,
                    rank: null,
                    nickname: duelMe.nickname,
                    metric: undefined,
                    line: `Play ${duelMe.matches_needed} more duels to qualify.`,
                }
            }
            if (!duelMe.rank) return null
            const ahead =
                chartRows.find((row) => row.rank === duelMe.rank! - 1) ?? null
            return {
                ranked: true,
                rank: duelMe.rank,
                nickname: duelMe.nickname,
                metric: percent(duelMe.win_rate),
                line: gapLine({
                    meRank: duelMe.rank,
                    meValue: Math.round(duelMe.win_rate * 100),
                    ahead,
                    unit: copy.unit,
                }),
            }
        }
        if (tab === 'duels' && duelBoard === 'ranked' && rankedMe) {
            if (!rankedMe.position || rankedMe.rating == null) {
                return {
                    ranked: false,
                    rank: null as number | null,
                    nickname: rankedMe.nickname,
                    metric: undefined as string | undefined,
                    line: `Placement ${rankedMe.games_played}/5. Finish placement games to join this chart.`,
                }
            }
            const ahead =
                chartRows.find((row) => row.rank === rankedMe.position! - 1) ??
                null
            return {
                ranked: true,
                rank: rankedMe.position,
                nickname: rankedMe.nickname,
                metric: String(rankedMe.rating),
                line: gapLine({
                    meRank: rankedMe.position,
                    meValue: rankedMe.rating,
                    ahead,
                    unit: copy.unit,
                }),
            }
        }
        if (tab !== 'duels' && tab !== 'party' && me) {
            if (!me.rank) {
                return {
                    ranked: false,
                    rank: null as number | null,
                    nickname: me.nickname,
                    metric: undefined as string | undefined,
                    line: me.nickname
                        ? 'A qualifying result puts you on this chart.'
                        : nicknamePrompt(isGuest, me.is_anonymous),
                }
            }
            const ahead =
                chartRows.find((row) => row.rank === me.rank! - 1) ?? null
            return {
                ranked: true,
                rank: me.rank,
                nickname: me.nickname,
                metric: String(me.max_streak),
                line: gapLine({
                    meRank: me.rank,
                    meValue: me.max_streak,
                    ahead,
                    unit: copy.unit,
                }),
            }
        }
        return null
    })()

    const selectTab = (next: Tab) => {
        setTab(next)
        setPage(0)
        setQuery('')
    }

    return (
        <main className='mx-auto min-h-screen max-w-[960px] px-3.5 py-8 sm:px-7 sm:py-10'>
            <Link
                href='/'
                className='inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-full border border-zinc-200 bg-zinc-100 px-3 transition-colors hover:bg-zinc-200 dark:border-zinc-800 dark:bg-[#18181b] dark:hover:bg-zinc-800'
                aria-label='Back to the game'
            >
                <svg
                    className='h-4 w-4 text-zinc-500 dark:text-zinc-400'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                >
                    <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M10 19l-7-7m0 0l7-7m-7 7h18'
                    />
                </svg>
                <span className='text-sm text-zinc-500 dark:text-zinc-400'>
                    Back to the game
                </span>
            </Link>

            <h1
                className={`${maleoTrials.className} mt-4 text-[40px] leading-[0.9] tracking-[0.04em] uppercase sm:text-[52px]`}
            >
                Leaderboard
            </h1>
            <div className='mt-2.5 flex flex-wrap items-center gap-2 text-sm leading-[1.45] text-zinc-500 dark:text-zinc-400'>
                <p>{copy.subtitle}</p>
                {tab === 'duels' && duelBoard === 'ranked' ? <BetaTag /> : null}
            </div>
            {needsNickname ? (
                <p className='mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-100'>
                    {nicknamePrompt(isGuest)}
                </p>
            ) : null}

            <div
                className={`mt-4 grid gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-100 p-1 sm:flex sm:rounded-full dark:border-zinc-800 dark:bg-[#18181b] ${
                    visibleTabs.length > 6 ? 'grid-cols-4' : 'grid-cols-3'
                }`}
            >
                {visibleTabs.map((item) => (
                    <button
                        key={item.id}
                        type='button'
                        onClick={() => selectTab(item.id)}
                        className={tabClass(tab === item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {tab === 'duels' ? (
                <div className='mt-2.5 flex flex-wrap gap-2'>
                    {DUEL_BOARDS.map((option) => (
                        <button
                            key={option.id}
                            type='button'
                            onClick={() => {
                                setDuelBoard(option.id)
                                setPage(0)
                                setQuery('')
                            }}
                            className={chipClass(duelBoard === option.id)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            ) : null}
            {tab === 'visual' ? (
                <div className='mt-2.5 flex flex-wrap gap-2'>
                    {VISUAL_LISTS.map((option) => (
                        <button
                            key={option.id}
                            type='button'
                            onClick={() => {
                                setVisualList(option.id)
                                setPage(0)
                                setQuery('')
                            }}
                            className={chipClass(visualList === option.id)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            ) : null}
            {tab === 'classic' ? (
                <div className='mt-2.5 flex flex-wrap gap-2'>
                    {CLASSIC_LISTS.map((option) => (
                        <button
                            key={option.id}
                            type='button'
                            onClick={() => {
                                setClassicList(option.id)
                                setPage(0)
                                setQuery('')
                            }}
                            className={chipClass(classicList === option.id)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            ) : null}
            {tab === 'encore' ? (
                <div className='mt-2.5 flex flex-wrap gap-2'>
                    {ENCORE_LISTS.map((option) => (
                        <button
                            key={option.id}
                            type='button'
                            onClick={() => {
                                setEncoreList(option.id)
                                setPage(0)
                                setQuery('')
                            }}
                            className={chipClass(encoreList === option.id)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            ) : null}
            {tab === 'visual' && visualList === 'infinite' ? (
                <div className='mt-2.5 flex flex-col gap-2'>
                    <div className='flex flex-wrap gap-2'>
                        {DIFFICULTIES.map((option) => (
                            <button
                                key={option}
                                type='button'
                                onClick={() => {
                                    setDifficulty(option)
                                    setPage(0)
                                    setQuery('')
                                }}
                                className={chipClass(difficulty === option)}
                            >
                                {DIFFICULTY_LABELS[option]}
                            </button>
                        ))}
                    </div>
                    <div className='flex flex-wrap gap-2'>
                        {IMAGE_MODES.map((option) => (
                            <button
                                key={option}
                                type='button'
                                onClick={() => {
                                    setImageMode(option)
                                    setPage(0)
                                    setQuery('')
                                }}
                                className={chipClass(imageMode === option)}
                            >
                                {IMAGE_MODE_LABELS[option]}
                            </button>
                        ))}
                    </div>
                </div>
            ) : null}

            <div className='mt-3'>
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder='Search a player'
                    aria-label='Search a player'
                    className='w-full rounded-[10px] border border-zinc-300 bg-white px-3 py-2.5 text-sm outline-none dark:border-zinc-600 dark:bg-[#0d0d10]'
                />
            </div>

            {error ? <p className='mt-4 text-sm'>{error}</p> : null}
            {loading ? (
                <p className='mt-6 text-sm text-zinc-500'>Loading the chart…</p>
            ) : (
                <>
                    {!searching && page === 0 ? (
                        <StagePodium
                            rows={chartRows}
                            unit={copy.unit}
                            detailSuffix={
                                tab === 'classic' ? 'avg guesses' : undefined
                            }
                        />
                    ) : null}
                    {chartRows.length === 0 ? (
                        <p className='mt-6 text-sm text-zinc-500'>
                            {copy.empty}
                        </p>
                    ) : searching || visibleRows.length > 0 ? (
                        <LeaderboardList
                            rows={visibleRows}
                            empty={
                                searching
                                    ? 'No players match that search.'
                                    : copy.empty
                            }
                            metricHead={copy.metricHead}
                            detailHead={copy.detailHead}
                            searching={searching}
                        />
                    ) : null}
                </>
            )}

            {showPager ? (
                <div className='mt-4 flex items-center justify-between gap-3'>
                    <button
                        type='button'
                        onClick={() =>
                            setPage((current) => Math.max(0, current - 1))
                        }
                        disabled={page === 0}
                        className={`${proximaNovaBold.className} cursor-pointer rounded-full border border-zinc-200 bg-zinc-100 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-[#18181b]`}
                    >
                        Previous
                    </button>
                    <p className='text-sm text-zinc-500 dark:text-zinc-400'>
                        {rangeStart}-{rangeEnd} of {total}
                    </p>
                    <button
                        type='button'
                        onClick={() =>
                            setPage((current) =>
                                Math.min(pageCount - 1, current + 1)
                            )
                        }
                        disabled={page >= pageCount - 1}
                        className={`${proximaNovaBold.className} cursor-pointer rounded-full border border-zinc-200 bg-zinc-100 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-[#18181b]`}
                    >
                        Next
                    </button>
                </div>
            ) : null}

            {you ? (
                <YouStrip
                    ranked={you.ranked}
                    rank={you.rank}
                    nickname={you.nickname}
                    line={you.line}
                    metric={you.metric}
                    unit={copy.unit}
                />
            ) : null}
        </main>
    )
}
