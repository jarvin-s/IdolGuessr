'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/auth/AuthProvider'
import LeaderboardList, {
    AccountImage,
    YouBadge,
} from '@/components/leaderboard/LeaderboardList'
import RankBadge from '@/components/ranked/RankBadge'
import RatingDisplay from '@/components/ranked/RatingDisplay'
import BetaTag from '@/components/ui/BetaTag'
import { fetchLeaderboard } from '@/lib/player'
import { fetchDuelLeaderboard, fetchPartyLeaderboard } from '@/lib/duels/api'
import { isEncoreModeEnabled } from '@/lib/music'
import { getRankedLeaderboard } from '@/lib/ranked/api'
import type { DuelLeaderboardMe, DuelLeaderboardRow } from '@/lib/duels/types'
import type { RankedLeaderboardMe, RankedLeaderboardRow } from '@/lib/ranked/types'
import {
    DIFFICULTIES,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'

const TABS = [
    { id: 'daily', label: 'Daily' },
    { id: 'infinite', label: 'Infinite' },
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
const PODIUM = [2, 1, 3] as const
const LIST_ROW_HEIGHT = '3rem'
const LIST_ROW_GAP = '0.5rem'
const VISIBLE_LIST_ROWS = 12

const IMAGE_MODES: ImageMode[] = ['pixelated', 'zoom']

function segmentClass(selected: boolean) {
    return `flex-1 shrink-0 cursor-pointer rounded-full px-2 py-1.5 text-xs transition-colors sm:text-sm ${
        selected
            ? 'bg-white font-medium dark:bg-zinc-900'
            : 'hover:bg-gray-200 dark:hover:bg-zinc-700'
    }`
}

function PodiumPortrait({ src }: { src?: string | null }) {
    if (!src) {
        return (
            <div className='h-16 w-16 rounded-full bg-gray-200 dark:bg-zinc-800' />
        )
    }
    return <AccountImage src={src} size='podium' />
}

function TopThree({
    rows,
    showAverage,
    showPoints,
}: {
    rows: LeaderboardRow[]
    showAverage: boolean
    showPoints: boolean
}) {
    if (rows.length === 0) return null

    return (
        <section className='mt-8 overflow-hidden' aria-label='Top 3'>
            <div className='flex items-end justify-center gap-2 sm:gap-3'>
                {PODIUM.map((rank) => {
                    const row = rows.find((entry) => entry.rank === rank)
                    const stage =
                        rank === 1
                            ? 'h-28 bg-amber-300 dark:bg-amber-500'
                            : rank === 2
                              ? 'h-16 bg-zinc-200 dark:bg-zinc-700'
                              : 'h-16 bg-orange-300 dark:bg-orange-800'
                    return (
                        <div
                            key={rank}
                            className='flex w-1/3 max-w-28 flex-col items-center'
                        >
                            {rank === 1 ? (
                                <span
                                    className='text-3xl leading-none'
                                    aria-hidden
                                >
                                    👑
                                </span>
                            ) : null}
                            <div className='mt-2'>
                                <PodiumPortrait src={row?.avatar_url} />
                            </div>
                            <p
                                className={`mt-2 w-full truncate px-1 text-center text-sm font-semibold ${
                                    row
                                        ? ''
                                        : 'text-gray-400 dark:text-zinc-600'
                                }`}
                            >
                                {row?.nickname ?? '—'}
                            </p>
                            <div className='mt-1 flex h-5 items-center'>
                                {row?.is_me ? <YouBadge prominent /> : null}
                            </div>
                            <p className='text-center text-base font-bold leading-4 text-gray-500 dark:text-gray-100'>
                                {row ? `${row.max_streak} streak` : '\u00a0'}
                                {row &&
                                showAverage &&
                                averageLabel(row.avg_guesses) ? (
                                    <>
                                        <br />
                                        {averageLabel(row.avg_guesses)} avg
                                        guesses
                                    </>
                                ) : null}
                                {row && showPoints && row.points != null ? (
                                    <>
                                        <br />
                                        {row.points} pts
                                    </>
                                ) : null}
                            </p>
                            {rank === 1 ? null : (
                                <span
                                    className={`mt-1 text-2xl leading-none ${row ? '' : 'opacity-40'}`}
                                    aria-hidden
                                >
                                    {rank === 2 ? '🥈' : '🥉'}
                                </span>
                            )}
                            <div
                                className={`mt-2 -mb-8 w-full rounded-t-2xl ${stage}`}
                            />
                        </div>
                    )
                })}
            </div>
        </section>
    )
}

function OptionGroup({
    label,
    children,
}: {
    label: string
    children: ReactNode
}) {
    return (
        <div>
            <p className='text-xs font-bold tracking-wide text-gray-500 uppercase dark:text-zinc-400'>
                {label}
            </p>
            <div className='mt-2'>{children}</div>
        </div>
    )
}

function percent(rate: number) {
    return `${Math.round(rate * 100)}%`
}

function partyFooter(me: DuelLeaderboardMe) {
    if (!me.eligible) {
        return (
            <>
                {me.matches === 0 ? 'Sign in, then choose' : 'Choose'} a nickname on your{' '}
                <Link href='/profile' className='font-semibold underline'>
                    profile page
                </Link>{' '}
                and you will show up on the leaderboard.
            </>
        )
    }
    if (me.matches_needed > 0) {
        return <>Play {me.matches_needed} more party games to qualify.</>
    }
    return (
        <>
            <span className='font-bold'>You:</span> {me.nickname} · {me.matches} games · {me.wins}{' '}
            wins · {percent(me.win_rate)}
            {me.rank ? ` · Rank ${me.rank}` : ''}
        </>
    )
}

function duelFooter(me: DuelLeaderboardMe) {
    if (!me.eligible) {
        return (
            <>
                {me.matches === 0 ? 'Sign in, then choose' : 'Choose'} a nickname on your{' '}
                <Link href='/profile' className='font-semibold underline'>
                    profile page
                </Link>{' '}
                and you will show up on the leaderboard.
            </>
        )
    }
    if (me.matches_needed > 0) {
        return <>Play {me.matches_needed} more duels to qualify.</>
    }
    return (
        <>
            <span className='font-bold'>You:</span> {me.nickname} · {me.wins}-{me.losses} ·{' '}
            {percent(me.win_rate)}
            {me.rank ? ` · Rank ${me.rank}` : ''}
        </>
    )
}

function rankedFooter(me: RankedLeaderboardMe) {
    return (
        <>
            <span className='font-bold'>You:</span> {me.nickname ?? 'Player'} ·{' '}
            <RatingDisplay rating={me.rating} gamesPlayed={me.games_played} size='sm' />
            {me.position ? ` · #${me.position}` : ''}
        </>
    )
}

export default function LeaderboardPage() {
    const { profile, isGuest } = useAuth()
    const needsNickname = !profile?.nickname?.trim()
    const [tab, setTab] = useState<Tab>('daily')
    const [duelBoard, setDuelBoard] = useState<(typeof DUEL_BOARDS)[number]['id']>('unranked')
    const [duelRows, setDuelRows] = useState<DuelLeaderboardRow[]>([])
    const [duelMe, setDuelMe] = useState<DuelLeaderboardMe | null>(null)
    const [partyRows, setPartyRows] = useState<DuelLeaderboardRow[]>([])
    const [partyMe, setPartyMe] = useState<DuelLeaderboardMe | null>(null)
    const [rankedRows, setRankedRows] = useState<RankedLeaderboardRow[]>([])
    const [rankedMe, setRankedMe] = useState<RankedLeaderboardMe | null>(null)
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

    useEffect(() => {
        const requested = new URLSearchParams(window.location.search).get('tab')
        if (requested === 'party') {
            setTab('party')
            return
        }
        if (requested === 'duels' || requested === 'ranked') {
            setTab('duels')
            setDuelBoard(requested === 'ranked' ? 'ranked' : 'unranked')
        }
    }, [])

    useEffect(() => {
        let cancelled = false
        const load = async () => {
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
                const data = await fetchLeaderboard(
                    tab,
                    tab === 'infinite'
                        ? difficulty
                        : tab === 'classic'
                          ? classicList
                          : tab === 'encore'
                            ? encoreList
                            : '',
                    tab === 'infinite' ? imageMode : '',
                    page * PAGE_SIZE
                )
                if (cancelled) return
                setRows(data.rows ?? [])
                setTotal(data.total ?? data.rows?.length ?? 0)
                setMe(data.me)
                setPartyRows([])
                setPartyMe(null)
                setError('')
            } catch (err) {
                if (!cancelled)
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Could not load the leaderboard.'
                    )
            }
        }
        void load()
        return () => {
            cancelled = true
        }
    }, [tab, duelBoard, difficulty, imageMode, classicList, encoreList, page])

    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
    const rangeStart = total === 0 ? 0 : page * PAGE_SIZE + 1
    const rangeEnd = Math.min(total, (page + 1) * PAGE_SIZE)

    return (
        <main className='mx-auto min-h-screen max-w-lg px-4 py-10'>
            <Link
                href='/'
                className='inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-full bg-gray-200 px-3 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                aria-label='Back to the game'
            >
                <svg
                    className='h-4 w-4 text-gray-600 dark:text-zinc-400'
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
                <span className='text-sm text-gray-600 dark:text-zinc-400'>
                    Back to the game
                </span>
            </Link>
            <h1 className='mt-4 text-3xl font-bold uppercase'>Leaderboard</h1>
            <div className='mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-zinc-400'>
                {tab === 'duels' && duelBoard === 'ranked' ? (
                    <>
                        Rating after 5 placement games.
                        <BetaTag />
                    </>
                ) : tab === 'duels' ? (
                    'Win rate after at least 10 duels. Guests and accounts without a nickname are left off.'
                ) : tab === 'party' ? (
                    'Win rate after at least 10 party games. Guests and accounts without a nickname are left off.'
                ) : tab === 'classic' ? (
                    'Highest streak. Equal streaks go to the lower average guesses. Guests and accounts without a nickname are left off.'
                ) : showEncorePoints ? (
                    'Highest streak. Equal streaks go to the higher points. Guests and accounts without a nickname are left off.'
                ) : (
                    'Highest streak. Guests and accounts without a nickname are left off.'
                )}
            </div>
            {needsNickname ? (
                <p className='mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-100'>
                    {isGuest ? 'Sign in, then choose' : 'Choose'} a nickname on
                    your{' '}
                    <Link href='/profile' className='font-semibold underline'>
                        profile page
                    </Link>{' '}
                    and you will show up on the leaderboard.
                </p>
            ) : null}
            <div className='mt-6 space-y-4'>
                <OptionGroup label='Gamemode:'>
                    <div className='flex overflow-x-auto rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                        {visibleTabs.map((item) => (
                            <button
                                key={item.id}
                                type='button'
                                onClick={() => {
                                    setTab(item.id)
                                    setPage(0)
                                }}
                                className={segmentClass(tab === item.id)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </OptionGroup>
                {tab === 'duels' ? (
                    <OptionGroup label='Board:'>
                        <div className='flex rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                            {DUEL_BOARDS.map((option) => (
                                <button
                                    key={option.id}
                                    type='button'
                                    onClick={() => {
                                        setDuelBoard(option.id)
                                        setPage(0)
                                    }}
                                    className={segmentClass(duelBoard === option.id)}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </OptionGroup>
                ) : null}
                {tab === 'classic' ? (
                    <OptionGroup label='Mode:'>
                        <div className='flex rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                            {CLASSIC_LISTS.map((option) => (
                                <button
                                    key={option.id}
                                    type='button'
                                    onClick={() => {
                                        setClassicList(option.id)
                                        setPage(0)
                                    }}
                                    className={segmentClass(
                                        classicList === option.id
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </OptionGroup>
                ) : null}
                {tab === 'encore' ? (
                    <OptionGroup label='Mode:'>
                        <div className='flex rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                            {ENCORE_LISTS.map((option) => (
                                <button
                                    key={option.id}
                                    type='button'
                                    onClick={() => {
                                        setEncoreList(option.id)
                                        setPage(0)
                                    }}
                                    className={segmentClass(
                                        encoreList === option.id
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </OptionGroup>
                ) : null}
                {tab === 'infinite' ? (
                    <>
                        <OptionGroup label='Difficulty:'>
                            <div className='flex rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                                {DIFFICULTIES.map((option) => (
                                    <button
                                        key={option}
                                        type='button'
                                        onClick={() => {
                                            setDifficulty(option)
                                            setPage(0)
                                        }}
                                        className={segmentClass(
                                            difficulty === option
                                        )}
                                    >
                                        {DIFFICULTY_LABELS[option]}
                                    </button>
                                ))}
                            </div>
                        </OptionGroup>
                        <OptionGroup label='Image:'>
                            <div className='flex rounded-full bg-gray-100 p-1 dark:bg-zinc-800'>
                                {IMAGE_MODES.map((option) => (
                                    <button
                                        key={option}
                                        type='button'
                                        onClick={() => {
                                            setImageMode(option)
                                            setPage(0)
                                        }}
                                        className={segmentClass(
                                            imageMode === option
                                        )}
                                    >
                                        {IMAGE_MODE_LABELS[option]}
                                    </button>
                                ))}
                            </div>
                        </OptionGroup>
                    </>
                ) : null}
            </div>
            {error ? <p className='mt-4 text-sm'>{error}</p> : null}
            {tab === 'duels' && duelBoard === 'unranked' ? (
                <LeaderboardList
                    rows={duelRows}
                    empty='No unranked duels yet.'
                    statLabel='Win rate'
                    renderStats={(row) => (
                        <>
                            {row.wins}-{row.losses} · {percent(row.win_rate)}
                        </>
                    )}
                    footer={duelMe ? duelFooter(duelMe) : null}
                />
            ) : tab === 'party' ? (
                <LeaderboardList
                    rows={partyRows}
                    empty='No party games yet.'
                    statLabel='Games · wins · %'
                    columns='grid grid-cols-[minmax(0,1fr)_3.25rem_10.5rem] items-center gap-3'
                    renderStats={(row) => (
                        <>
                            {row.matches} · {row.wins} · {percent(row.win_rate)}
                        </>
                    )}
                    footer={partyMe ? partyFooter(partyMe) : null}
                />
            ) : tab === 'duels' ? (
                <LeaderboardList
                    rows={rankedRows.map((row) => ({ ...row, rank: row.position }))}
                    empty='No ranked players yet.'
                    statLabel='Rating'
                    columns='grid grid-cols-[minmax(0,1fr)_6.75rem_4.25rem] items-center gap-3'
                    renderRank={(row) => <RankBadge rating={row.rating} size='sm' />}
                    renderStats={(row) => (
                        <span className='proportional-nums'>{row.rating}</span>
                    )}
                    footer={rankedMe ? rankedFooter(rankedMe) : null}
                />
            ) : page === 0 ? (
                <TopThree
                    rows={rows}
                    showAverage={tab === 'classic'}
                    showPoints={showEncorePoints}
                />
            ) : null}
            {tab !== 'duels' && rows.length === 0 ? (
                <p className='mt-6 text-sm text-gray-500'>
                    No ranked streaks yet.
                </p>
            ) : tab !== 'duels' && tab !== 'party' && rows.some((row) => row.rank > 3) ? (
                <ol
                    className='hide-scrollbar mt-6 flex flex-col gap-2 overflow-y-auto'
                    style={{
                        maxHeight: `calc(${VISIBLE_LIST_ROWS} * ${LIST_ROW_HEIGHT} + ${VISIBLE_LIST_ROWS} * ${LIST_ROW_GAP} + ${LIST_ROW_HEIGHT} / 2)`,
                    }}
                >
                    {rows
                        .filter((row) => row.rank > 3)
                        .map((row) => (
                            <li
                                key={`${row.rank}-${row.nickname}`}
                                className={`flex h-12 shrink-0 items-center justify-between gap-3 rounded-lg px-3 text-sm ${
                                    row.is_me
                                        ? 'bg-amber-50 dark:bg-zinc-800'
                                        : 'bg-gray-50 dark:bg-zinc-900'
                                }`}
                            >
                                <span className='flex min-w-0 items-center gap-2'>
                                    {row.avatar_url ? (
                                        <AccountImage
                                            src={row.avatar_url}
                                            size='list'
                                        />
                                    ) : null}
                                    <span className='truncate'>
                                        {row.rank}. {row.nickname}
                                    </span>
                                    {row.is_me ? (
                                        <YouBadge prominent={false} />
                                    ) : null}
                                </span>
                                <span className='shrink-0'>
                                    {row.max_streak}
                                    {tab === 'classic' || showEncorePoints
                                        ? ' streak'
                                        : null}
                                    {tab === 'classic' &&
                                    averageLabel(row.avg_guesses) ? (
                                        <span className='font-bold text-gray-500 dark:text-gray-100'>
                                            {' '}
                                            · {averageLabel(
                                                row.avg_guesses
                                            )}{' '}
                                            avg guesses
                                        </span>
                                    ) : null}
                                    {showEncorePoints && row.points != null ? (
                                        <span className='font-bold text-gray-500 dark:text-gray-100'>
                                            {' '}
                                            · {row.points} pts
                                        </span>
                                    ) : null}
                                </span>
                            </li>
                        ))}
                </ol>
            ) : null}
            {tab !== 'duels' && total > PAGE_SIZE ? (
                <div className='mt-4 flex items-center justify-between gap-3'>
                    <button
                        type='button'
                        onClick={() =>
                            setPage((current) => Math.max(0, current - 1))
                        }
                        disabled={page === 0}
                        className='cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                    >
                        Previous
                    </button>
                    <p className='text-sm text-gray-500 dark:text-zinc-400'>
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
                        className='cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                    >
                        Next
                    </button>
                </div>
            ) : null}
            {tab !== 'duels' && me ? (
                <p className='mt-6 rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-zinc-700'>
                    <span className='font-bold'>You:</span> {me.nickname ?? '?'}{' '}
                    · <span className='font-bold'>Best streak:</span>{' '}
                    {me.max_streak}
                    {tab === 'classic' && averageLabel(me.avg_guesses) ? (
                        <>
                            {' '}
                            ·{' '}
                            <span className='font-bold'>
                                Average guesses:
                            </span>{' '}
                            {averageLabel(me.avg_guesses)}
                        </>
                    ) : null}
                    {showEncorePoints && me.points != null ? (
                        <>
                            {' '}
                            · <span className='font-bold'>Points:</span>{' '}
                            {me.points}
                        </>
                    ) : null}{' '}
                    · <span className='font-bold'>Rank:</span> {me.rank ?? '?'}
                    {me.nickname ? null : (
                        <>
                            {' '}
                            ·{' '}
                            {me.is_anonymous
                                ? 'Sign in and add a nickname on your '
                                : 'Add a nickname on your '}
                            <Link
                                href='/profile'
                                className='font-semibold underline'
                            >
                                profile page
                            </Link>{' '}
                            and you will show up on the leaderboard.
                        </>
                    )}
                </p>
            ) : null}
        </main>
    )
}
