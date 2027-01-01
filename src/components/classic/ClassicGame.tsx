'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { motion } from 'motion/react'
import ColorLegend, {
    ProfileSourceNote,
} from '@/components/classic/ColorLegend'
import GuessGrid from '@/components/classic/GuessGrid'
import { classicRevealMs } from '@/components/classic/GuessRow'
import ClassicFilterLabels from '@/components/classic/ClassicFilterLabels'
import ClassicFilterModal from '@/components/classic/ClassicFilterModal'
import ClassicWinModal from '@/components/classic/ClassicWinModal'
import IdolSearchInput from '@/components/classic/IdolSearchInput'
import GameHeader from '@/components/game/GameHeader'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import { useClassicLayout } from '@/utils/classicLayout'
import FeedbackModal from '@/components/modals/FeedbackModal'
import SurveyModal from '@/components/modals/SurveyModal'
import ClassicHelpModal from '@/components/classic/ClassicHelpModal'
import HistoryModal from '@/components/modals/HistoryModal'
import InfoModal from '@/components/modals/InfoModal'
import {
    classicPoolVersion,
    getAvailableClassicDailyDates,
    getClassicPool,
    syncClassicPool,
    giveUpClassic,
    loadClassicDaily,
    loadClassicDailyByDate,
    matchesClassicGroup,
    revealClassicHistory,
    startClassicRound,
    submitClassic,
    submitClassicHistoryGuess,
    type ClassicCandidate,
    type ClassicGame as ClassicState,
    type ClassicGroup,
    type ClassicMode,
} from '@/lib/classic'
import { usePostGameSurvey } from '@/hooks/usePostGameSurvey'
import { ensureBrowserSession } from '@/lib/supabase'
import { subscribeTabVisible } from '@/utils/tabVisible'
import { formatGenFilter, isActiveInfiniteGenFilter } from '@/utils/genFilter'
import {
    loadClassicInfiniteSettings,
    saveClassicInfiniteSettings,
    type ClassicInfiniteSettings,
} from '@/utils/classicInfiniteSettings'
import {
    getClassicGame,
    getProfile,
    getStreaks,
    playerReady,
    joinOverviewRefresh,
    refreshOverview,
    savePlayerSettings,
    subscribePlayer,
    type StreakRow,
} from '@/lib/player'
import localFont from 'next/font/local'

const maleoTrials = localFont({
    src: '../../../public/fonts/maleotrials-black.otf',
})

function friendly(error: unknown) {
    const message =
        error instanceof Error ? error.message : 'Something went wrong'
    if (message.includes('already_guessed'))
        return 'You already guessed that idol'
    if (message.includes('no_idol')) return 'No idols match this filter yet'
    if (message.includes('idol_outside_filter'))
        return 'That idol is outside this generation filter'
    if (message.includes('not_authenticated'))
        return 'Still signing you in. Try again.'
    if (message.includes('no_active_game'))
        return 'This round is already finished'
    if (message.includes('round_in_progress'))
        return 'Finish this idol before starting another'
    if (message.includes('no_daily')) return 'There is no idol for that date'
    return message
}

function formatHistoryDate(dateStr: string) {
    const date = new Date(dateStr + 'T00:00:00')
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })
}

function formatCountdown(ms: number) {
    const total = Math.max(0, Math.floor(ms / 1000))
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    return [hours, minutes, seconds]
        .map((part) => part.toString().padStart(2, '0'))
        .join(':')
}

function filterLabel(group: ClassicGroup) {
    if (group === 'girl-group') return 'Girl groups'
    if (group === 'boy-group') return 'Boy groups'
    return 'All groups'
}

function classicStreak(mode: ClassicMode): StreakRow | null {
    return (
        getStreaks().find(
            (row) => row.mode === 'classic' && row.difficulty === mode
        ) ?? null
    )
}

function averageGuesses(row: StreakRow | null) {
    if (!row || row.total_wins <= 0) return null
    return ((row.win_guesses ?? 0) / row.total_wins).toFixed(1)
}

export default function ClassicGame({ mode }: { mode: ClassicMode }) {
    const router = useRouter()
    const { cards } = useClassicLayout()
    const { attributeReveal } = useColorblind()
    const [game, setGame] = useState<ClassicState | null>(null)
    const [pool, setPool] = useState<ClassicCandidate[]>([])
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [newestId, setNewestId] = useState<number | null>(null)
    const [endAt, setEndAt] = useState<string | null>(null)
    const [winCount, setWinCount] = useState<number | null>(null)
    const [yesterday, setYesterday] = useState<{
        name: string
        number: number
    } | null>(null)
    const [serverOffset, setServerOffset] = useState(0)
    const [now, setNow] = useState(() => Date.now())
    const [resultOpen, setResultOpen] = useState(true)
    const [playMore, setPlayMore] = useState(false)
    const [revealHold, setRevealHold] = useState(false)
    const [confirmGiveUp, setConfirmGiveUp] = useState(false)
    const [streak, setStreak] = useState<StreakRow | null>(null)
    const [streakHold, setStreakHold] = useState<number | null>(null)
    const [endedStreak, setEndedStreak] = useState<number | null>(null)
    const [filterOpen, setFilterOpen] = useState(false)
    const [showInfo, setShowInfo] = useState(false)
    const [showHelp, setShowHelp] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [feedbackFromInfo, setFeedbackFromInfo] = useState(false)
    const [showHistory, setShowHistory] = useState(false)
    const [historyDate, setHistoryDate] = useState<string | null>(null)
    const [historyGame, setHistoryGame] = useState<ClassicState | null>(null)
    const todayResultOpen = useRef(true)
    const rolled = useRef(false)
    const busyRef = useRef(false)
    const holdResult = useRef(false)
    const revealTimer = useRef<number | null>(null)
    const setupReady = useRef(false)
    const [savedSetup, setSavedSetup] =
        useState<ClassicInfiniteSettings | null>(null)

    useEffect(() => {
        const sync = () => {
            setGame(getClassicGame(mode))
            setStreak(classicStreak(mode))
        }
        sync()
        return subscribePlayer(sync)
    }, [mode])

    const playMoreArmed = useRef(false)

    const dismissHelp = (reopenInfo = false) => {
        setShowHelp(false)
        if (reopenInfo) setShowInfo(true)
        void savePlayerSettings({ seen_notices: { classic: true } })
    }

    const offerPlayMore = useCallback(() => {
        if (mode !== 'daily') return
        if (!playerReady()) {
            playMoreArmed.current = true
            return
        }
        playMoreArmed.current = false
        if (getProfile()?.seen_notices?.classic_infinite) return
        setPlayMore(true)
        void savePlayerSettings({ seen_notices: { classic_infinite: true } })
    }, [mode])

    useEffect(() => {
        return subscribePlayer(() => {
            if (playMoreArmed.current) offerPlayMore()
        })
    }, [offerPlayMore])

    useEffect(() => {
        const check = () => {
            if (!playerReady()) return
            if (!getProfile()?.seen_notices?.classic) setShowHelp(true)
        }
        check()
        return subscribePlayer(check)
    }, [])

    useEffect(() => {
        let cancel = false
        let loadId = 0
        let loaded = false
        let firstLoadActive = false
        const load = async () => {
            if (firstLoadActive) return
            const background = loaded
            const currentLoad = ++loadId
            if (!background) {
                firstLoadActive = true
                setLoading(true)
                setError('')
            }
            try {
                await ensureBrowserSession()
                await (background ? refreshOverview() : joinOverviewRefresh())
                if (mode === 'daily') {
                    const [idols, daily] = await Promise.all([
                        getClassicPool(),
                        loadClassicDaily(),
                    ])
                    if (cancel || currentLoad !== loadId) return
                    let list =
                        daily.poolVersion &&
                        classicPoolVersion(idols) !== daily.poolVersion
                            ? await getClassicPool(daily.poolVersion)
                            : idols
                    if (cancel || currentLoad !== loadId) return
                    const fresh = await syncClassicPool()
                    if (cancel || currentLoad !== loadId) return
                    if (fresh) list = fresh
                    setPool(list)
                    setEndAt(daily.endAt)
                    setServerOffset(
                        new Date(daily.serverNow).getTime() - Date.now()
                    )
                    setWinCount(daily.winCount)
                    setYesterday(
                        daily.yesterdayName && daily.yesterdayNumber
                            ? {
                                  name: daily.yesterdayName,
                                  number: daily.yesterdayNumber,
                              }
                            : null
                    )
                } else {
                    const fresh = await syncClassicPool()
                    const idols = fresh ?? (await getClassicPool())
                    if (cancel || currentLoad !== loadId) return
                    setPool(idols)
                }
                loaded = true
            } catch (err) {
                if (!cancel && !background) setError(friendly(err))
            } finally {
                if (!background) {
                    firstLoadActive = false
                    if (!cancel) setLoading(false)
                }
            }
        }
        void load()
        const unsubscribe = subscribeTabVisible(() => void load())
        return () => {
            cancel = true
            unsubscribe()
        }
    }, [mode])

    useEffect(() => {
        if (mode !== 'daily' || !endAt) return
        const id = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(id)
    }, [mode, endAt])

    const remaining = endAt
        ? new Date(endAt).getTime() - (now + serverOffset)
        : null

    useEffect(() => {
        if (
            mode !== 'daily' ||
            remaining == null ||
            remaining > 0 ||
            rolled.current
        )
            return
        rolled.current = true
        void loadClassicDaily()
            .then(async (daily) => {
                const offset = new Date(daily.serverNow).getTime() - Date.now()
                setEndAt(daily.endAt)
                setServerOffset(offset)
                setWinCount(daily.winCount)
                setYesterday(
                    daily.yesterdayName && daily.yesterdayNumber
                        ? {
                              name: daily.yesterdayName,
                              number: daily.yesterdayNumber,
                          }
                        : null
                )
                setResultOpen(true)
                rolled.current =
                    new Date(daily.endAt).getTime() - (Date.now() + offset) <= 0
                setPool(await getClassicPool(daily.poolVersion || undefined))
            })
            .catch((err) => setError(friendly(err)))
    }, [mode, remaining])

    const inHistory = historyDate !== null && historyGame !== null
    const activeGame = inHistory ? historyGame : game
    const finished =
        activeGame?.status === 'won' || activeGame?.status === 'gave_up'
    const survey = usePostGameSurvey(
        mode === 'daily' && finished && !inHistory,
        'classic'
    )
    const countdown = remaining == null ? null : formatCountdown(remaining)
    const filteredGens = isActiveInfiniteGenFilter(game?.genFilter ?? undefined)
        ? game?.genFilter
        : null
    const suggestions = useMemo(() => {
        const filter = activeGame?.groupFilter ?? 'both'
        const gens = mode === 'infinite' ? filteredGens : null
        return pool.filter((idol) => {
            if (!matchesClassicGroup(idol, filter)) return false
            if (!gens) return true
            return idol.gen != null && gens.includes(idol.gen)
        })
    }, [pool, activeGame?.groupFilter, filteredGens, mode])

    const finishReveal = useCallback(() => {
        if (revealTimer.current != null) {
            window.clearTimeout(revealTimer.current)
            revealTimer.current = null
        }
        if (!holdResult.current) return
        holdResult.current = false
        setStreakHold(null)
        setRevealHold(false)
        setResultOpen(true)
    }, [])

    useEffect(() => {
        return () => {
            if (revealTimer.current != null)
                window.clearTimeout(revealTimer.current)
        }
    }, [])

    const showFinishedResult = (solved: boolean) => {
        if (solved && attributeReveal) {
            holdResult.current = true
            setRevealHold(true)
            setResultOpen(false)
            if (revealTimer.current != null)
                window.clearTimeout(revealTimer.current)
            revealTimer.current = window.setTimeout(
                finishReveal,
                classicRevealMs() + 50
            )
            return
        }
        holdResult.current = false
        setRevealHold(false)
        setResultOpen(true)
    }

    const pick = async (idol: ClassicCandidate) => {
        if (busyRef.current || activeGame?.status !== 'in_progress') return
        if (activeGame.guesses.some((guess) => guess.id === idol.id)) {
            setError('You already guessed that idol')
            return
        }
        busyRef.current = true
        setBusy(true)
        setError('')
        try {
            setNewestId(idol.id)
            if (inHistory && historyDate) {
                const result = await submitClassicHistoryGuess(
                    historyDate,
                    idol.id
                )
                setHistoryGame((current) =>
                    current
                        ? {
                              ...current,
                              guesses: [...current.guesses, result.guess],
                              status: result.status,
                              answer: result.answer,
                          }
                        : current
                )
                if (result.solved) {
                    setEndedStreak(null)
                    showFinishedResult(true)
                }
                return
            }
            const before = classicStreak(mode)?.current_streak ?? 0
            const result = await submitClassic(mode, idol.id)
            const missedLimit = result.status === 'gave_up'
            if (missedLimit) setEndedStreak(before)
            if (result.solved && attributeReveal) setStreakHold(before)
            if (result.solved || missedLimit) {
                if (result.solved) setEndedStreak(null)
                if (result.solved && mode === 'daily')
                    setWinCount((count) => (count ?? 0) + 1)
                showFinishedResult(Boolean(result.solved))
            }
        } catch (err) {
            setError(friendly(err))
        } finally {
            busyRef.current = false
            setBusy(false)
        }
    }

    const reveal = async () => {
        setBusy(true)
        setError('')
        try {
            if (inHistory && historyDate) {
                const revealed = await revealClassicHistory(historyDate)
                setHistoryGame((current) =>
                    current
                        ? {
                              ...current,
                              status: 'gave_up',
                              answer: revealed,
                          }
                        : current
                )
                setConfirmGiveUp(false)
                setResultOpen(true)
                return
            }
            const ended = classicStreak(mode)?.current_streak ?? 0
            await giveUpClassic(mode)
            setEndedStreak(ended)
            setConfirmGiveUp(false)
            setResultOpen(true)
        } catch (err) {
            setError(friendly(err))
        } finally {
            setBusy(false)
        }
    }

    const handleSelectHistoryDate = async (date: string) => {
        setShowHistory(false)
        setError('')
        let past: Awaited<ReturnType<typeof loadClassicDailyByDate>>
        try {
            past = await loadClassicDailyByDate(date)
        } catch (err) {
            setError(friendly(err))
            return
        }
        if (!past) {
            setError('There is no idol for that date')
            return
        }
        if (!inHistory) todayResultOpen.current = resultOpen
        if (past.poolVersion) {
            setPool(await getClassicPool(past.poolVersion))
        }
        setHistoryDate(past.playDate)
        setHistoryGame(past.game)
        setNewestId(null)
        setEndedStreak(null)
        setStreakHold(null)
        setConfirmGiveUp(false)
        holdResult.current = false
        setRevealHold(false)
        setResultOpen(false)
    }

    const handleExitHistoryMode = () => {
        setHistoryDate(null)
        setHistoryGame(null)
        setNewestId(null)
        setEndedStreak(null)
        setStreakHold(null)
        setConfirmGiveUp(false)
        holdResult.current = false
        setRevealHold(false)
        setResultOpen(todayResultOpen.current)
        setError('')
    }

    const handlePlayAnother = () => {
        setResultOpen(false)
        setShowHistory(true)
    }

    const next = () => {
        const local = loadClassicInfiniteSettings()
        const remote = getClassicGame('infinite')
        const saved = remote
            ? {
                  group: remote.groupFilter,
                  gens: remote.genFilter ?? local.gens,
                  maxGuesses: remote.maxGuesses,
                  saved: remote.reuseFilters === true || local.saved,
              }
            : local
        setResultOpen(false)
        if (saved.saved) {
            void begin(saved)
            return
        }
        setFilterOpen(true)
    }

    const begin = useCallback(async (settings: ClassicInfiniteSettings) => {
        if (
            busyRef.current ||
            getClassicGame('infinite')?.status === 'in_progress'
        )
            return
        busyRef.current = true
        setBusy(true)
        setError('')
        const stored = saveClassicInfiniteSettings(settings)
        setSavedSetup(stored)
        try {
            const round = await startClassicRound(
                stored.group,
                stored.gens,
                stored.maxGuesses,
                stored.saved
            )
            setPool(await getClassicPool(round.poolVersion || undefined))
            setNewestId(null)
            setEndedStreak(null)
            setStreakHold(null)
            setConfirmGiveUp(false)
            setFilterOpen(false)
            setResultOpen(false)
        } catch (err) {
            setError(friendly(err))
            setFilterOpen(true)
        } finally {
            busyRef.current = false
            setBusy(false)
        }
    }, [])

    useEffect(() => {
        if (mode !== 'infinite') return
        const decide = () => {
            if (loading || !playerReady() || setupReady.current) return
            setupReady.current = true
            const local = loadClassicInfiniteSettings()
            const remote = getClassicGame('infinite')
            const saved = remote
                ? {
                      group: remote.groupFilter,
                      gens: remote.genFilter ?? local.gens,
                      maxGuesses: remote.maxGuesses,
                      saved: remote.reuseFilters === true || local.saved,
                  }
                : local
            setSavedSetup(saved)
            if (saved.saved) saveClassicInfiniteSettings(saved)
            if (remote?.status) return
            if (saved.saved) void begin(saved)
            else setFilterOpen(true)
        }
        decide()
        return subscribePlayer(decide)
    }, [mode, loading, begin])

    const groupLabel = filterLabel(game?.groupFilter ?? 'both')
    const genLabel =
        mode === 'infinite' && filteredGens
            ? formatGenFilter(filteredGens)
            : null
    const average = averageGuesses(streak)
    const showReveal = mode === 'infinite' && game?.status === 'in_progress'
    const showResult = finished && !revealHold
    const resultStreak =
        streakHold != null
            ? streakHold
            : game?.status === 'gave_up'
              ? (endedStreak ?? streak?.current_streak ?? 0)
              : (streak?.current_streak ?? 0)

    return (
        <div className='min-h-screen bg-white dark:bg-zinc-950'>
            <div className='mx-auto w-full sm:max-w-md'>
                {inHistory ? (
                    <div className='flex items-center justify-between px-4 pt-3'>
                        <button
                            type='button'
                            onClick={handleExitHistoryMode}
                            className='flex cursor-pointer items-center gap-2 rounded-full bg-gray-100 px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700'
                        >
                            <svg
                                className='h-4 w-4'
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
                            Back to today
                        </button>
                        <div className='flex flex-col items-end text-right'>
                            <div className='text-xs font-medium text-gray-400 dark:text-zinc-500'>
                                PAST IDOL
                            </div>
                            <div className='text-sm font-medium text-pink-600'>
                                {formatHistoryDate(historyDate!)}
                            </div>
                        </div>
                    </div>
                ) : (
                    <GameHeader
                        timer={mode === 'daily' && countdown ? countdown : ''}
                        onShowHelp={() => setShowHelp(true)}
                        onShowFeedback={() => {
                            setFeedbackFromInfo(false)
                            setShowFeedback(true)
                        }}
                        onShowHistory={
                            mode === 'daily'
                                ? () => setShowHistory(true)
                                : undefined
                        }
                        gameMode='classic'
                        onGameModeChange={() => {}}
                        showModeToggle={false}
                        currentStreak={resultStreak}
                        onLogoClick={() => router.push('/')}
                    />
                )}
            </div>

            <div className='mx-auto w-full max-w-7xl px-4 pb-6'>
                <div className='mx-auto mt-4 w-full max-w-md'>
                    <div className='mb-3 text-center'>
                        <h1 className='relative flex items-center justify-center gap-1.5 text-5xl font-bold text-black dark:text-white'>
                            Classic
                            <ProfileSourceNote
                                onReport={() => {
                                    setFeedbackFromInfo(false)
                                    setShowFeedback(true)
                                }}
                            />
                        </h1>
                        {mode === 'daily' && !inHistory && winCount !== null && (
                            <p className='mt-2 text-sm text-gray-500 italic dark:text-zinc-400'>
                                <span className='font-semibold text-pink-600 not-italic'>
                                    {winCount.toLocaleString()}
                                </span>{' '}
                                {winCount === 1 ? 'person has' : 'people have'}{' '}
                                guessed today&apos;s idol
                            </p>
                        )}
                        {mode === 'infinite' && (
                            <ClassicFilterLabels
                                groupLabel={groupLabel}
                                genLabel={genLabel}
                            />
                        )}
                        {mode === 'infinite' &&
                        game?.status === 'in_progress' &&
                        game.maxGuesses ? (
                            <p className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                                {Math.max(
                                    0,
                                    game.maxGuesses - game.guesses.length
                                )}{' '}
                                {Math.max(
                                    0,
                                    game.maxGuesses - game.guesses.length
                                ) === 1
                                    ? 'guess'
                                    : 'guesses'}{' '}
                                left
                            </p>
                        ) : null}
                    </div>
                    {loading ? (
                        <p className='mt-6 text-center text-sm text-gray-500 dark:text-zinc-400'>
                            Loading...
                        </p>
                    ) : (
                        <>
                            {mode === 'daily' && !inHistory && yesterday && (
                                <p className='mb-3 text-center text-sm text-gray-500 dark:text-zinc-400'>
                                    Yesterday&apos;s idol was{' '}
                                    <span className='font-semibold text-gray-900 dark:text-zinc-100'>
                                        {yesterday.name}
                                    </span>{' '}
                                    <span className='font-semibold text-pink-600'>
                                        #{yesterday.number}
                                    </span>
                                </p>
                            )}
                            <IdolSearchInput
                                pool={suggestions}
                                excludedIds={
                                    activeGame?.guesses.map(
                                        (guess) => guess.id
                                    ) ?? []
                                }
                                disabled={
                                    busy ||
                                    activeGame?.status !== 'in_progress'
                                }
                                pending={
                                    busy &&
                                    activeGame?.status === 'in_progress'
                                }
                                success={
                                    activeGame?.status === 'won' && !revealHold
                                }
                                keepGuess={activeGame?.status === 'won'}
                                lockedName={
                                    finished
                                        ? (activeGame?.answer?.name ?? '')
                                        : ''
                                }
                                onOpen={() => {}}
                                onPick={(idol) => void pick(idol)}
                            />
                        </>
                    )}
                </div>

                {!loading && (
                    <>
                        <ColorLegend />
                        {error && (
                            <p className='mt-3 text-center text-sm text-red-600'>
                                {error}
                            </p>
                        )}
                        {(mode === 'daily' &&
                            ((activeGame?.status === 'in_progress' &&
                                activeGame.guesses.length >= 3) ||
                                showResult)) ||
                        (mode === 'infinite' && (showReveal || showResult)) ? (
                            <div className='mt-4 flex justify-center'>
                                {showResult ? (
                                    <div className='flex flex-wrap items-center justify-center gap-2'>
                                        <button
                                            type='button'
                                            onClick={() => setResultOpen(true)}
                                            className='cursor-pointer rounded-full bg-pink-600 px-4 py-2 font-bold text-white hover:bg-pink-700'
                                        >
                                            Result
                                        </button>
                                        {inHistory ? (
                                            <button
                                                type='button'
                                                onClick={handlePlayAnother}
                                                className='cursor-pointer rounded-full bg-gray-100 px-4 py-2 font-bold text-gray-800 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                                            >
                                                Play another idol
                                            </button>
                                        ) : null}
                                    </div>
                                ) : (
                                    <button
                                        type='button'
                                        onClick={() => setConfirmGiveUp(true)}
                                        className={`${maleoTrials.className} cursor-pointer rounded-full bg-red-600 px-4 py-1 text-xl font-bold text-white uppercase hover:bg-red-700`}
                                    >
                                        {mode === 'infinite'
                                            ? 'Reveal'
                                            : 'Give up'}
                                    </button>
                                )}
                            </div>
                        ) : null}
                        <GuessGrid
                            guesses={activeGame?.guesses ?? []}
                            newestId={newestId}
                            onRevealEnd={finishReveal}
                            cards={cards}
                        />
                    </>
                )}
            </div>

            <GiveUpModal
                open={confirmGiveUp}
                busy={busy}
                history={inHistory}
                onCancel={() => setConfirmGiveUp(false)}
                onReveal={() => void reveal()}
            />
            <ClassicWinModal
                open={!loading && finished && resultOpen}
                mode={mode}
                answer={activeGame?.answer ?? null}
                guesses={activeGame?.guesses ?? []}
                dailyId={activeGame?.dailyId ?? null}
                stats={
                    inHistory
                        ? null
                        : {
                              streak: resultStreak,
                              best: streak?.max_streak ?? 0,
                              average,
                              ended:
                                  activeGame?.status === 'gave_up' &&
                                  endedStreak != null,
                          }
                }
                onClose={() => {
                    setResultOpen(false)
                    if (mode === 'daily' && !inHistory)
                        survey.onResultModalClosed(offerPlayMore)
                }}
                onNext={mode === 'infinite' ? () => void next() : undefined}
                onChangeSettings={
                    mode === 'infinite'
                        ? () => {
                              setResultOpen(false)
                              setFilterOpen(true)
                          }
                        : undefined
                }
                onPlayAnother={inHistory ? handlePlayAnother : undefined}
            />
            {mode === 'daily' && survey.survey ? (
                <SurveyModal
                    open={survey.open}
                    survey={survey.survey}
                    onDismiss={survey.dismiss}
                    onSubmit={survey.submit}
                />
            ) : null}
            <InfoModal
                isOpen={showInfo}
                onClose={() => setShowInfo(false)}
                onShowFeedback={() => {
                    setFeedbackFromInfo(true)
                    setShowInfo(false)
                    setShowFeedback(true)
                }}
                onShowHelp={() => {
                    setShowInfo(false)
                    setShowHelp(true)
                }}
                onShowHistory={() => {
                    setShowInfo(false)
                    setShowHistory(true)
                }}
                gameMode={mode === 'daily' ? 'daily' : 'unlimited'}
            />
            {mode === 'daily' && (
                <HistoryModal
                    isOpen={showHistory}
                    onClose={() => setShowHistory(false)}
                    onSelectDate={(date) => {
                        void handleSelectHistoryDate(date)
                    }}
                    onBack={() => setShowHistory(false)}
                    loadDates={getAvailableClassicDailyDates}
                />
            )}
            <ClassicHelpModal
                isOpen={showHelp}
                onClose={() => dismissHelp(false)}
                onBack={() => dismissHelp(true)}
            />
            <FeedbackModal
                isOpen={showFeedback}
                onClose={() => setShowFeedback(false)}
                onBack={() => {
                    setShowFeedback(false)
                    if (feedbackFromInfo) setShowInfo(true)
                }}
            />
            {mode === 'daily' && !inHistory && playMore && (
                <div className='fixed inset-0 z-[520] flex items-center justify-center bg-black/50 p-4'>
                    <motion.div
                        role='dialog'
                        aria-modal='true'
                        aria-labelledby='play-more-title'
                        className='relative w-full max-w-sm rounded-md bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                        initial={{ y: 16, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                    >
                        <button
                            type='button'
                            onClick={() => setPlayMore(false)}
                            className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                            aria-label='Close'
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
                                    d='M6 18L18 6M6 6l12 12'
                                />
                            </svg>
                        </button>
                        <h2
                            id='play-more-title'
                            className='mt-6 text-xl font-bold text-black dark:text-zinc-100'
                        >
                            Want more idols? Keep playing in Classic Infinite!
                        </h2>
                        <p className='mt-2 text-sm text-gray-600 dark:text-zinc-400'>
                            Enjoy never-ending idol guessing!
                        </p>
                        <Link
                            href='/classic/infinite'
                            className='mx-auto mt-6 flex w-[200px] items-center justify-center gap-2 rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-purple-900 px-2 py-2 font-semibold text-white transition-colors hover:bg-green-500 hover:via-pink-500 hover:to-pink-900'
                        >
                            <svg
                                xmlns='http://www.w3.org/2000/svg'
                                width='24'
                                height='24'
                                viewBox='0 0 512 512'
                                aria-hidden
                            >
                                <path
                                    fill='currentColor'
                                    d='M382 136c-40.87 0-73.46 20.53-93.6 37.76l-.71.61l-11.47 12.47l25.32 41.61l18.74-18.79C339.89 193.1 361.78 184 382 184c40.8 0 74 32.3 74 72s-33.2 72-74 72c-62 0-104.14-81.95-104.56-82.78C275 240.29 221.56 136 130 136C62.73 136 8 189.83 8 256s54.73 120 122 120c32.95 0 65.38-13.11 93.79-37.92l.61-.54l11.38-12.38l-25.33-41.61l-18.83 18.88C172 319.4 151.26 328 130 328c-40.8 0-74-32.3-74-72s33.2-72 74-72c62 0 104.14 81.95 104.56 82.78C237 271.71 290.44 376 382 376c67.27 0 122-53.83 122-120s-54.73-120-122-120'
                                />
                            </svg>
                            Play Infinite
                        </Link>
                    </motion.div>
                </div>
            )}
            {mode === 'infinite' && (
                <ClassicFilterModal
                    open={filterOpen && game?.status !== 'in_progress'}
                    value={game?.groupFilter ?? savedSetup?.group ?? 'both'}
                    gens={game?.genFilter ?? savedSetup?.gens ?? null}
                    maxGuesses={
                        game?.maxGuesses ?? savedSetup?.maxGuesses ?? null
                    }
                    saved={savedSetup?.saved ?? false}
                    busy={busy}
                    onClose={
                        game?.status
                            ? () => {
                                  setFilterOpen(false)
                                  if (finished && !holdResult.current)
                                      setResultOpen(true)
                              }
                            : undefined
                    }
                    onStart={(settings) => void begin(settings)}
                />
            )}
        </div>
    )
}

function GiveUpModal({
    open,
    busy,
    history = false,
    onCancel,
    onReveal,
}: {
    open: boolean
    busy: boolean
    history?: boolean
    onCancel: () => void
    onReveal: () => void
}) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-600 flex items-center justify-center bg-black/40 px-4'>
            <div
                className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='classic-give-up-title'
            >
                <button
                    type='button'
                    onClick={onCancel}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    aria-label='Close'
                >
                    <CloseIcon />
                </button>
                <h2 id='classic-give-up-title' className='text-xl font-bold'>
                    Give up?
                </h2>
                <p className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                    {history
                        ? 'This reveals the answer.'
                        : 'This reveals the answer and ends your streak.'}
                </p>
                <div className='mt-6 flex justify-center gap-2'>
                    <button
                        type='button'
                        onClick={onCancel}
                        className={`${maleoTrials.className} cursor-pointer rounded-full bg-gray-200 px-4 py-1 text-xl font-bold uppercase transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700`}
                    >
                        Cancel
                    </button>
                    <button
                        type='button'
                        onClick={onReveal}
                        disabled={busy}
                        className={`${maleoTrials.className} cursor-pointer rounded-full bg-red-600 px-4 py-1 text-xl font-bold text-white uppercase hover:bg-red-700 disabled:opacity-60`}
                    >
                        Reveal
                    </button>
                </div>
            </div>
        </div>
    )
}

function CloseIcon() {
    return (
        <svg
            className='h-4 w-4'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
        >
            <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M6 18L18 6M6 6l12 12'
            />
        </svg>
    )
}
