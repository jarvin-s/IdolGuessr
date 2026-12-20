'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import GameHeader from '@/components/game/GameHeader'
import FeedbackModal from '@/components/modals/FeedbackModal'
import HistoryModal from '@/components/modals/HistoryModal'
import {
    GiphyClipProvider,
    giphyMp4Url,
    useGiphyClipActive,
} from '@/components/unshuffled/GiphyClip'
import PuzzleBoard from '@/components/unshuffled/PuzzleBoard'
import PuzzlePiece from '@/components/unshuffled/PuzzlePiece'
import UnshuffledGroupFilterModal from '@/components/unshuffled/UnshuffledGroupFilterModal'
import UnshuffledPauseModal from '@/components/unshuffled/UnshuffledPauseModal'
import UnshuffledModeModal from '@/components/unshuffled/UnshuffledModeModal'
import UnshuffledStartModal from '@/components/unshuffled/UnshuffledStartModal'
import {
    scatterPosition,
    scatterSpots,
    type ScatterSpot,
} from '@/components/unshuffled/scatter'
import {
    isLockedSlot,
    LOCKED_SLOTS,
    useUnshuffledGame,
} from '@/hooks/useUnshuffledGame'
import { useSnippetPlayer } from '@/hooks/useSnippetPlayer'
import {
    getAvailableUnshuffledDailyDates,
    getCurrentUnshuffledDaily,
    getRandomUnshuffledSong,
    getUnshuffledArtists,
    getUnshuffledDailyByDate,
    submitUnshuffledResult,
    type UnshuffledArtist,
    type UnshuffledDaily,
    type UnshuffledMode,
    type UnshuffledSong,
} from '@/lib/unshuffled'
import {
    loadUnshuffledDailyCompletion,
    loadUnshuffledGroups,
    saveUnshuffledDailyCompletion,
    saveUnshuffledGroups,
} from '@/utils/unshuffledStorage'

const CHECK_PENALTY_SECONDS = 10
const RECENT_SONG_LIMIT = 50

function formatUnshuffledTime(totalSeconds: number) {
    const safe = Math.max(0, totalSeconds)
    const minutes = Math.floor(safe / 60)
    const seconds = safe % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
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

function formatGroupSelection(groups: string[]) {
    if (groups.length === 0) return 'All groups'
    if (groups.length === 1) return groups[0]
    return `${groups.length} groups`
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

function errorMessage(err: unknown) {
    return err instanceof Error ? err.message : 'Could not load the song'
}

export default function UnshuffledGame({ mode }: { mode: UnshuffledMode }) {
    const router = useRouter()
    const [song, setSong] = useState<UnshuffledSong | null>(null)
    const [daily, setDaily] = useState<UnshuffledDaily | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [started, setStarted] = useState(false)
    const [hoverSlot, setHoverSlot] = useState<number | null>(null)
    const [songLoading, setSongLoading] = useState(false)
    const [penaltySeconds, setPenaltySeconds] = useState(0)
    const [elapsedMs, setElapsedMs] = useState(0)
    const [clockRunning, setClockRunning] = useState(false)
    const [paused, setPaused] = useState(false)
    const [frozenSeconds, setFrozenSeconds] = useState<number | null>(null)
    const [artists, setArtists] = useState<UnshuffledArtist[]>([])
    const [groups, setGroups] = useState<string[]>([])
    const [filterOpen, setFilterOpen] = useState(false)
    const [resultDismissed, setResultDismissed] = useState(false)
    const [modeOpen, setModeOpen] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [showRules, setShowRules] = useState(false)
    const [byEar, setByEar] = useState(false)
    const [showHistory, setShowHistory] = useState(false)
    const [historyDate, setHistoryDate] = useState<string | null>(null)
    const [historyDaily, setHistoryDaily] = useState<UnshuffledDaily | null>(
        null
    )
    const saved = useRef(false)
    const startedAt = useRef<number | null>(null)
    const elapsedMsRef = useRef(0)
    const secondsRef = useRef(0)
    const recentSongs = useRef<number[]>([])
    const todaySession = useRef<{
        started: boolean
        elapsedMs: number
        penaltySeconds: number
        frozenSeconds: number | null
        startedAt: number | null
        saved: boolean
        paused: boolean
    } | null>(null)
    const todayGame = useUnshuffledGame()
    const pastGame = useUnshuffledGame()
    const inHistory = historyDate !== null && historyDaily !== null
    const {
        board,
        tray,
        checksUsed,
        correctSlots,
        won,
        scatterSeed,
        place,
        returnToTray,
        check,
        shuffle,
        resetKeepingCorrect,
    } = inHistory ? pastGame : todayGame
    const restoreTodaySolved = todayGame.restoreSolved

    useEffect(() => {
        if (!won) setResultDismissed(false)
    }, [won])

    const {
        playSlice,
        playSequence,
        stop,
        unlock,
        playing,
        activePiece,
        volume,
        setVolume,
    } = useSnippetPlayer(song?.previewUrl ?? null)

    function rememberSong(id: number) {
        recentSongs.current = [
            id,
            ...recentSongs.current.filter((item) => item !== id),
        ].slice(0, RECENT_SONG_LIMIT)
    }

    useEffect(() => {
        let cancelled = false

        async function loadDaily() {
            const today = await getCurrentUnshuffledDaily()
            if (cancelled) return
            setDaily(today)
            setSong(today.song)
            const completion = loadUnshuffledDailyCompletion(today.dailyId)
            if (completion) {
                saved.current = true
                restoreTodaySolved(completion.checks)
                setFrozenSeconds(completion.seconds)
                setStarted(true)
            }
        }

        async function loadInfinite() {
            const list = await getUnshuffledArtists().catch(
                (): UnshuffledArtist[] => []
            )
            const savedGroups = loadUnshuffledGroups()
            const known = new Set(list.map((artist) => artist.name))
            const validGroups =
                list.length > 0
                    ? savedGroups.filter((name) => known.has(name))
                    : savedGroups
            if (validGroups.length !== savedGroups.length) {
                saveUnshuffledGroups(validGroups)
            }
            if (cancelled) return
            setArtists(list)
            setGroups(validGroups)
            const next = await getRandomUnshuffledSong({ artists: validGroups })
            if (cancelled) return
            recentSongs.current = [next.id]
            setSong(next)
        }

        ;(mode === 'daily' ? loadDaily() : loadInfinite())
            .catch((err: unknown) => {
                if (!cancelled) setError(errorMessage(err))
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => {
            cancelled = true
        }
    }, [mode, restoreTodaySolved])

    useEffect(() => {
        if (!clockRunning) return
        const id = window.setInterval(() => {
            if (startedAt.current === null) return
            const next = Date.now() - startedAt.current
            elapsedMsRef.current = next
            setElapsedMs(next)
        }, 200)
        return () => window.clearInterval(id)
    }, [clockRunning])

    useEffect(() => {
        if (!started || won) return

        function onVisibilityChange() {
            if (document.visibilityState !== 'hidden') return
            if (startedAt.current !== null) {
                const next = Date.now() - startedAt.current
                elapsedMsRef.current = next
                setElapsedMs(next)
                startedAt.current = null
            }
            setClockRunning(false)
            stop()
            setPaused(true)
        }

        document.addEventListener('visibilitychange', onVisibilityChange)
        return () =>
            document.removeEventListener('visibilitychange', onVisibilityChange)
    }, [started, won, stop])

    const liveSeconds = Math.floor(elapsedMs / 1000) + penaltySeconds
    const displaySeconds = frozenSeconds ?? liveSeconds
    secondsRef.current = displaySeconds

    useEffect(() => {
        if (!won || !song || saved.current) return
        const seconds = secondsRef.current
        saved.current = true
        setClockRunning(false)
        setFrozenSeconds(seconds)
        if (mode === 'daily' && daily && !inHistory) {
            saveUnshuffledDailyCompletion({
                dailyId: daily.dailyId,
                seconds,
                checks: checksUsed,
            })
        }
        if (inHistory) return
        void submitUnshuffledResult(
            song.id,
            checksUsed,
            seconds,
            mode,
            daily?.dailyId
        ).catch((err: unknown) => {
            console.error(err)
            if (mode === 'infinite') saved.current = false
        })
    }, [won, song, checksUsed, mode, daily, inHistory])

    const spots = useMemo(() => scatterSpots(scatterSeed), [scatterSeed])
    const scattered = useMemo(() => {
        const groups: [number[], number[]] = [[], []]
        for (const piece of tray) {
            const spot = spots.get(piece)
            if (!spot) continue
            groups[spot.group].push(piece)
        }
        for (const group of groups) {
            group.sort(
                (a, b) =>
                    (spots.get(a)?.index ?? 0) - (spots.get(b)?.index ?? 0)
            )
        }
        return groups
    }, [tray, spots])

    function handleDragMove(slot: number | null) {
        setHoverSlot(slot !== null && !isLockedSlot(slot) ? slot : null)
    }

    function handleDragEnd(piece: number, slot: number | null) {
        const target = slot !== null && !isLockedSlot(slot) ? slot : null
        setHoverSlot(null)
        if (target === null) {
            const from = board.indexOf(piece)
            if (from >= 0 && !isLockedSlot(from)) returnToTray(from)
            return
        }
        place(piece, target)
    }

    function playBoard() {
        if (playing) {
            stop()
            return
        }
        playSequence(board.filter((piece): piece is number => piece !== null))
    }

    function playBoardFrom(piece: number) {
        const slot = board.indexOf(piece)
        if (slot < 0) {
            playSlice(piece)
            return
        }
        playSequence(
            board.slice(slot).filter((item): item is number => item !== null)
        )
    }

    function resetClock() {
        startedAt.current = Date.now()
        elapsedMsRef.current = 0
        setElapsedMs(0)
        setPenaltySeconds(0)
        setFrozenSeconds(null)
        setPaused(false)
        setClockRunning(true)
    }

    function resumeGame() {
        startedAt.current = Date.now() - elapsedMsRef.current
        setPaused(false)
        setClockRunning(true)
    }

    function handleCheck() {
        if (won) return
        setPenaltySeconds((current) => current + CHECK_PENALTY_SECONDS)
        check()
    }

    function playAgain() {
        saved.current = false
        stop()
        shuffle()
        resetClock()
    }

    function resetBoard() {
        saved.current = false
        stop()
        resetKeepingCorrect()
    }

    async function loadRandomSong(selection = groups) {
        if (songLoading) return
        setSongLoading(true)
        setError('')
        try {
            const next = await getRandomUnshuffledSong({
                artists: selection,
                exclude: song
                    ? [song.id, ...recentSongs.current]
                    : recentSongs.current,
            })
            rememberSong(next.id)
            saved.current = false
            stop()
            shuffle()
            if (started) resetClock()
            setSong(next)
        } catch (err: unknown) {
            setError(errorMessage(err))
        } finally {
            setSongLoading(false)
        }
    }

    function applyGroups(next: string[]) {
        setFilterOpen(false)
        setGroups(next)
        saveUnshuffledGroups(next)
        recentSongs.current = []
        void loadRandomSong(next)
    }

    async function handleSelectHistoryDate(date: string) {
        setShowHistory(false)
        setError('')
        stop()
        if (!inHistory) {
            todaySession.current = {
                started,
                elapsedMs: elapsedMsRef.current,
                penaltySeconds,
                frozenSeconds,
                startedAt: startedAt.current,
                saved: saved.current,
                paused,
            }
        }
        const past = await getUnshuffledDailyByDate(date)
        if (!past) {
            todaySession.current = null
            if (!daily) setError('There is no song today')
            return
        }
        pastGame.shuffle()
        saved.current = false
        setHistoryDate(date)
        setHistoryDaily(past)
        setSong(past.song)
        setStarted(false)
        setPaused(false)
        setClockRunning(false)
        setFrozenSeconds(null)
        setPenaltySeconds(0)
        setElapsedMs(0)
        elapsedMsRef.current = 0
        startedAt.current = null
        setResultDismissed(false)
    }

    function handleExitHistoryMode() {
        stop()
        pastGame.shuffle()
        setHistoryDate(null)
        setHistoryDaily(null)
        setSong(daily?.song ?? null)
        setPaused(false)
        setClockRunning(false)
        startedAt.current = null
        const session = todaySession.current
        todaySession.current = null
        if (daily) {
            const completion = loadUnshuffledDailyCompletion(daily.dailyId)
            if (completion) {
                saved.current = true
                todayGame.restoreSolved(completion.checks)
                setFrozenSeconds(completion.seconds)
                setStarted(true)
                setPenaltySeconds(0)
                setElapsedMs(completion.seconds * 1000)
                elapsedMsRef.current = completion.seconds * 1000
                setResultDismissed(true)
                setError('')
                return
            }
        }
        saved.current = session?.saved ?? false
        setStarted(session?.started ?? false)
        setPenaltySeconds(session?.penaltySeconds ?? 0)
        setFrozenSeconds(session?.frozenSeconds ?? null)
        setElapsedMs(session?.elapsedMs ?? 0)
        elapsedMsRef.current = session?.elapsedMs ?? 0
        setResultDismissed(false)
        if (
            session?.started &&
            session.frozenSeconds == null &&
            !session.paused
        ) {
            startedAt.current = Date.now() - session.elapsedMs
            setPaused(false)
            setClockRunning(true)
        } else {
            setPaused(Boolean(session?.paused && session.started))
        }
        if (!daily) setError('There is no song today')
        else setError('')
    }

    const hasUncheckedPiece = board.some(
        (piece, slot) =>
            piece !== null &&
            !isLockedSlot(slot) &&
            !correctSlots.includes(slot)
    )

    return (
        <main className='mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-8'>
            {inHistory ? (
                <div className='relative z-[560] -mx-4 flex items-center justify-between px-4 pt-3 sm:mx-auto sm:w-full sm:max-w-md'>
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
                            PAST SONG
                        </div>
                        <div className='text-sm font-medium text-pink-600'>
                            {formatHistoryDate(historyDate!)}
                        </div>
                    </div>
                </div>
            ) : (
                <GameHeader
                    className='relative z-[560] -mx-4 sm:mx-auto sm:w-full sm:max-w-md'
                    timer=''
                    onShowHelp={() => setShowRules(true)}
                    onShowFeedback={() => setShowFeedback(true)}
                    onShowHistory={
                        mode === 'daily'
                            ? () => setShowHistory(true)
                            : undefined
                    }
                    historyLabel='Past songs'
                    gameMode='daily'
                    onGameModeChange={() => {}}
                    showModeToggle={false}
                    onLogoClick={() => router.push('/', { scroll: false })}
                />
            )}
            {!inHistory && (
                <div className='mt-4 flex justify-end'>
                    <button
                        type='button'
                        onClick={() => setModeOpen(true)}
                        className='inline-flex h-8 cursor-pointer items-center rounded-full bg-gray-200 px-3 text-sm text-gray-600 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700'
                    >
                        {mode === 'daily' ? 'Daily' : 'Unlimited'}
                    </button>
                </div>
            )}

            {error && (
                <p className='mt-8 text-center text-sm text-red-600'>{error}</p>
            )}

            {song && (
                <GiphyClipProvider
                    src={song.giphyId ? giphyMp4Url(song.giphyId) : null}
                    suspended={byEar}
                >
                    <div className='relative mt-4 w-full py-1 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_27.5rem_minmax(0,1fr)] lg:items-stretch lg:py-8'>
                        <ScatterPane
                            pieces={scattered[0]}
                            spots={spots}
                            wide
                            artworkUrl={song.artworkUrl}
                            className='relative z-10 hidden lg:col-start-1 lg:row-start-1 lg:block'
                            pieceClassName='h-[5.5rem] w-[5.5rem] rounded-xl shadow-lg'
                            activePiece={activePiece}
                            byEar={byEar}
                            onTap={playSlice}
                            onDragMove={handleDragMove}
                            onDragEnd={handleDragEnd}
                        />
                        <div className='relative z-0 mx-auto w-full max-w-[320px] md:max-w-[27.5rem] lg:col-start-2 lg:row-start-1'>
                            <div className='mb-3 flex flex-col items-center gap-y-2'>
                                <div
                                    aria-hidden
                                    className='hidden rounded-full px-3 py-1.5 font-mono text-sm font-bold tabular-nums md:invisible md:block'
                                >
                                    {formatUnshuffledTime(displaySeconds)}
                                </div>
                                <div
                                    className={`rounded-full bg-gray-200 px-3 py-1.5 font-mono text-xl font-bold text-black dark:bg-zinc-800 dark:text-zinc-100 ${
                                        started ? '' : 'invisible'
                                    }`}
                                >
                                    {formatUnshuffledTime(displaySeconds)}
                                </div>
                                <div className='order-2 flex min-w-0 items-center justify-center gap-1 md:order-none md:gap-2'>
                                    {!(mode === 'daily' && won) && (
                                        <button
                                            type='button'
                                            onClick={handleCheck}
                                            disabled={won}
                                            aria-hidden={!hasUncheckedPiece}
                                            tabIndex={hasUncheckedPiece ? 0 : -1}
                                            className={`inline-flex items-center justify-center gap-1 rounded-full bg-pink-500 p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors hover:bg-pink-600 md:px-3 md:py-2 md:text-sm dark:bg-pink-800 dark:hover:bg-pink-700 ${
                                                hasUncheckedPiece
                                                    ? 'cursor-pointer'
                                                    : 'pointer-events-none invisible'
                                            }`}
                                        >
                                            <span
                                                aria-hidden
                                                className='inline-block h-4 w-4 bg-current mask-contain mask-center mask-no-repeat'
                                                style={{
                                                    maskImage:
                                                        'url(/icons/checkmark.svg)',
                                                    WebkitMaskImage:
                                                        'url(/icons/checkmark.svg)',
                                                }}
                                            />
                                            Check
                                        </button>
                                    )}
                                    {mode === 'daily' && won && (
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setResultDismissed(false)
                                            }
                                            className='inline-flex cursor-pointer items-center justify-center rounded-full bg-pink-500 p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors hover:bg-pink-600 md:px-3 md:py-2 md:text-sm dark:bg-pink-800 dark:hover:bg-pink-700'
                                        >
                                            Results
                                        </button>
                                    )}
                                    {mode === 'infinite' && (
                                        <>
                                            <button
                                                type='button'
                                                onClick={() =>
                                                    setFilterOpen(true)
                                                }
                                                aria-label={`Groups: ${formatGroupSelection(groups)}`}
                                                className='inline-flex cursor-pointer items-center justify-center gap-1 rounded-full bg-zinc-500 p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors hover:bg-zinc-600 md:px-3 md:py-2 md:text-sm dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                            >
                                                <FilterIcon />
                                                <span className='hidden max-w-[8rem] truncate md:inline'>
                                                    {formatGroupSelection(
                                                        groups
                                                    )}
                                                </span>
                                            </button>
                                            <button
                                                type='button'
                                                onClick={() =>
                                                    void loadRandomSong()
                                                }
                                                disabled={songLoading}
                                                className='inline-flex cursor-pointer items-center justify-center gap-1 rounded-full bg-zinc-500 p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors hover:bg-zinc-600 md:px-3 md:py-2 md:text-sm dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                            >
                                                <span
                                                    aria-hidden
                                                    className='inline-block h-4 w-4 bg-current mask-contain mask-center mask-no-repeat'
                                                    style={{
                                                        maskImage:
                                                            'url(/icons/dice.svg)',
                                                        WebkitMaskImage:
                                                            'url(/icons/dice.svg)',
                                                    }}
                                                />
                                                {songLoading
                                                    ? 'Loading…'
                                                    : 'Get random song'}
                                            </button>
                                        </>
                                    )}
                                    {!(mode === 'daily' && won) && (
                                        <button
                                            type='button'
                                            onClick={resetBoard}
                                            disabled={!hasUncheckedPiece || won}
                                            aria-label='Reset'
                                            aria-hidden={!hasUncheckedPiece}
                                            tabIndex={hasUncheckedPiece ? 0 : -1}
                                            className={`inline-flex items-center justify-center rounded-full bg-pink-500 p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors hover:bg-pink-600 md:px-3 md:py-2 md:text-sm dark:bg-pink-800 dark:hover:bg-pink-700 ${
                                                hasUncheckedPiece
                                                    ? 'cursor-pointer'
                                                    : 'pointer-events-none invisible'
                                            }`}
                                        >
                                            <span
                                                aria-hidden
                                                className='inline-block h-4 w-4 bg-current mask-contain mask-center mask-no-repeat'
                                                style={{
                                                    maskImage:
                                                        'url(/icons/reset.svg)',
                                                    WebkitMaskImage:
                                                        'url(/icons/reset.svg)',
                                                }}
                                            />
                                            <span className='hidden md:inline'>
                                                Reset
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </div>
                            <PuzzleBoard
                                board={board}
                                artworkUrl={song.artworkUrl}
                                hoverSlot={hoverSlot}
                                correctSlots={correctSlots}
                                lockedSlots={LOCKED_SLOTS}
                                activePiece={activePiece}
                                byEar={byEar}
                                onTap={playBoardFrom}
                                onDragMove={handleDragMove}
                                onDragEnd={handleDragEnd}
                            />
                            <GiphyCredit hidden={byEar} />
                        </div>
                        <ScatterPane
                            pieces={scattered[1]}
                            spots={spots}
                            wide
                            artworkUrl={song.artworkUrl}
                            className='relative z-10 hidden lg:col-start-3 lg:row-start-1 lg:block'
                            pieceClassName='h-[5.5rem] w-[5.5rem] rounded-xl shadow-lg'
                            activePiece={activePiece}
                            byEar={byEar}
                            onTap={playSlice}
                            onDragMove={handleDragMove}
                            onDragEnd={handleDragEnd}
                        />
                    </div>

                    <div className='mt-2 flex items-center justify-center gap-3'>
                        <button
                            type='button'
                            aria-pressed={byEar}
                            onClick={() => setByEar((on) => !on)}
                            className={`inline-flex h-7 cursor-pointer items-center rounded-full px-3 text-sm font-bold ${
                                byEar
                                    ? 'bg-pink-500 text-white'
                                    : 'bg-gray-200 text-gray-600 hover:bg-gray-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                            }`}
                        >
                            By ear
                        </button>
                        <button
                            type='button'
                            onClick={playBoard}
                            aria-label={
                                playing ? 'Stop preview' : 'Play the board'
                            }
                            className='flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black text-white dark:bg-white dark:text-black'
                        >
                            {playing ? <PauseIcon /> : <PlayIcon />}
                        </button>
                        <label className='flex items-center gap-3'>
                            <span className='text-sm text-gray-500 dark:text-zinc-400'>
                                Volume
                            </span>
                            <input
                                type='range'
                                min={0}
                                max={100}
                                step={1}
                                value={Math.round(volume * 100)}
                                onChange={(event) =>
                                    setVolume(Number(event.target.value) / 100)
                                }
                                className='h-2 w-24 cursor-pointer accent-black dark:accent-white'
                            />
                        </label>
                    </div>

                    <ScatterPane
                        pieces={tray}
                        spots={spots}
                        wide={false}
                        artworkUrl={song.artworkUrl}
                        className='relative z-10 mx-auto mt-3 h-28 w-full max-w-[27.5rem] lg:hidden'
                        pieceClassName='h-14 w-14 rounded-xl shadow-lg'
                        activePiece={activePiece}
                        byEar={byEar}
                        onTap={playSlice}
                        onDragMove={handleDragMove}
                        onDragEnd={handleDragEnd}
                    />

                    <p className='mt-8 text-center text-sm text-gray-500 dark:text-zinc-500'>
                        {song.trackViewUrl ? (
                            <a
                                href={song.trackViewUrl}
                                target='_blank'
                                rel='noreferrer'
                                className='underline'
                            >
                                Preview courtesy of Apple Music
                            </a>
                        ) : (
                            'Preview courtesy of Apple Music'
                        )}
                    </p>

                    {won && !resultDismissed && (
                        <div className='fixed inset-0 z-[640] flex items-center justify-center bg-black/40 px-4'>
                            <div
                                className='w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                                role='dialog'
                                aria-labelledby='unshuffled-result-title'
                            >
                                <SolvedPicture song={song} />
                                <h2
                                    id='unshuffled-result-title'
                                    className='mt-3 text-2xl font-bold'
                                >
                                    {song.songName}
                                </h2>
                                <p className='text-gray-500 dark:text-zinc-400'>
                                    {song.artistName}
                                </p>
                                <p className='mt-1 text-sm text-gray-500 dark:text-zinc-400'>
                                    Solved in{' '}
                                    {formatUnshuffledTime(displaySeconds)} with{' '}
                                    {checksUsed}{' '}
                                    {checksUsed === 1 ? 'check' : 'checks'}
                                </p>
                                {mode === 'daily' && daily && !inHistory ? (
                                    <>
                                        <NextDailyCountdown daily={daily} />
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setResultDismissed(true)
                                            }
                                            className='mt-3 w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black dark:bg-zinc-800 dark:text-white'
                                        >
                                            Close
                                        </button>
                                    </>
                                ) : mode === 'daily' && inHistory ? (
                                    <>
                                        <button
                                            type='button'
                                            onClick={handleExitHistoryMode}
                                            className='mt-6 w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white dark:bg-white dark:text-black'
                                        >
                                            Back to today
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setResultDismissed(true)
                                            }
                                            className='mt-3 w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black dark:bg-zinc-800 dark:text-white'
                                        >
                                            Close
                                        </button>
                                    </>
                                ) : (
                                    <div className='mt-6 flex flex-col gap-2'>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                void loadRandomSong()
                                            }
                                            disabled={songLoading}
                                            className='w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white disabled:cursor-wait disabled:opacity-60 dark:bg-white dark:text-black'
                                        >
                                            {songLoading
                                                ? 'Loading…'
                                                : 'Next song'}
                                        </button>
                                        <button
                                            type='button'
                                            onClick={playAgain}
                                            disabled={songLoading}
                                            className='w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black disabled:cursor-wait disabled:opacity-60 dark:bg-zinc-800 dark:text-white'
                                        >
                                            Play again
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </GiphyClipProvider>
            )}

            <UnshuffledPauseModal open={paused && !won} onResume={resumeGame} />

            <UnshuffledModeModal
                open={modeOpen}
                active={mode}
                onClose={() => setModeOpen(false)}
                onDaily={() => {
                    setModeOpen(false)
                    if (mode !== 'daily') router.push('/unshuffled')
                }}
                onUnlimited={() => {
                    setModeOpen(false)
                    if (mode !== 'infinite') router.push('/unshuffled/infinite')
                }}
            />

            <UnshuffledStartModal
                open={!started}
                mode={mode}
                loading={loading || songLoading}
                error={error}
                groupLabel={formatGroupSelection(groups)}
                past={inHistory}
                onChooseGroups={() => setFilterOpen(true)}
                onPastSongs={
                    mode === 'daily' ? () => setShowHistory(true) : undefined
                }
                onStart={() => {
                    setStarted(true)
                    resetClock()
                    void unlock()
                }}
            />

            {mode === 'daily' && (
                <HistoryModal
                    isOpen={showHistory}
                    onClose={() => setShowHistory(false)}
                    onSelectDate={(date) => {
                        void handleSelectHistoryDate(date)
                    }}
                    onBack={() => setShowHistory(false)}
                    loadDates={getAvailableUnshuffledDailyDates}
                    title='Past Songs'
                    description="Select a date to play that day's song."
                    footnote='Highlighted dates have past songs available to play'
                />
            )}

            {mode === 'infinite' && (
                <UnshuffledGroupFilterModal
                    open={filterOpen}
                    artists={artists}
                    selected={groups}
                    onClose={() => setFilterOpen(false)}
                    onConfirm={applyGroups}
                />
            )}

            <FeedbackModal
                isOpen={showFeedback}
                onClose={() => setShowFeedback(false)}
                onBack={() => setShowFeedback(false)}
            />
            <UnshuffledRulesModal
                open={showRules}
                mode={mode}
                onClose={() => setShowRules(false)}
            />
        </main>
    )
}

function UnshuffledRulesModal({
    open,
    mode,
    onClose,
}: {
    open: boolean
    mode: UnshuffledMode
    onClose: () => void
}) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-[700] flex items-center justify-center bg-black/40 px-4'>
            <div
                className='w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='unshuffled-rules-title'
            >
                <h2 id='unshuffled-rules-title' className='text-2xl font-bold'>
                    How to play
                </h2>
                <ul className='mt-4 space-y-2 text-left text-sm text-gray-600 dark:text-zinc-300'>
                    <li>
                        {mode === 'daily'
                            ? "Today's song has been scrambled."
                            : 'A song has been scrambled.'}
                    </li>
                    <li>
                        Tap a piece to hear it, then drag it into the puzzle.
                    </li>
                    <li>A green square shows where the piece will land.</li>
                    <li>The two corner pieces are already in place.</li>
                    <li>
                        Stuck? Tap Check to see which pieces are right (+10
                        seconds penalty).
                    </li>
                </ul>
                <button
                    type='button'
                    onClick={onClose}
                    className='mt-6 w-full cursor-pointer rounded-full bg-pink-500 py-3 font-semibold text-white'
                >
                    Close
                </button>
            </div>
        </div>
    )
}

function GiphyCredit({ hidden }: { hidden: boolean }) {
    const active = useGiphyClipActive()
    if (!active || hidden) return null
    return (
        <p className='mt-2 text-center text-xs text-gray-500 dark:text-zinc-500'>
            <a
                href='https://giphy.com/'
                target='_blank'
                rel='noreferrer'
                className='underline'
            >
                Powered by GIPHY
            </a>
        </p>
    )
}

function SolvedPicture({ song }: { song: UnshuffledSong }) {
    const active = useGiphyClipActive()
    if (active && song.giphyId) {
        return (
            <video
                src={giphyMp4Url(song.giphyId)}
                muted
                loop
                autoPlay
                playsInline
                className='mx-auto h-40 w-40 rounded-lg object-cover'
                aria-label={`${song.songName} clip`}
            />
        )
    }
    return (
        <div
            className='mx-auto h-40 w-40 rounded-lg bg-cover bg-center'
            style={{ backgroundImage: `url("${song.artworkUrl}")` }}
            role='img'
            aria-label={`${song.songName} artwork`}
        />
    )
}

function NextDailyCountdown({ daily }: { daily: UnshuffledDaily }) {
    const offset = useMemo(
        () => new Date(daily.serverNow).getTime() - Date.now(),
        [daily.serverNow]
    )
    const endAt = new Date(daily.endAt).getTime()
    const [now, setNow] = useState(() => Date.now() + offset)

    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now() + offset), 1000)
        return () => window.clearInterval(id)
    }, [offset])

    const remaining = endAt - now

    if (remaining <= 0) {
        return (
            <button
                type='button'
                onClick={() => window.location.reload()}
                className='mt-6 w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white dark:bg-white dark:text-black'
            >
                Play the new song
            </button>
        )
    }

    return (
        <div className='mt-6'>
            <p className='text-sm text-gray-500 dark:text-zinc-400'>
                Next song in
            </p>
            <p className='font-mono text-2xl font-bold tabular-nums'>
                {formatCountdown(remaining)}
            </p>
        </div>
    )
}

function ScatterPane({
    pieces,
    spots,
    wide,
    artworkUrl,
    className,
    pieceClassName,
    activePiece,
    byEar,
    onTap,
    onDragMove,
    onDragEnd,
}: {
    pieces: number[]
    spots: Map<number, ScatterSpot>
    wide: boolean
    artworkUrl: string
    className: string
    pieceClassName: string
    activePiece: number | null
    byEar: boolean
    onTap: (piece: number) => void
    onDragMove: (slot: number | null) => void
    onDragEnd: (piece: number, slot: number | null) => void
}) {
    return (
        <div className={className}>
            {pieces.map((piece) => {
                const spot = spots.get(piece)
                if (!spot) return null
                const position = scatterPosition(spot, wide)
                return (
                    <div
                        key={piece}
                        className='absolute hover:z-[30]'
                        style={{
                            left: `${position.x}%`,
                            top: `${position.y}%`,
                            zIndex: Math.round(position.y),
                            transform: `translate(-50%, -50%) rotate(${position.rotate}deg)`,
                        }}
                    >
                        <PuzzlePiece
                            piece={piece}
                            artworkUrl={artworkUrl}
                            className={pieceClassName}
                            active={activePiece === piece}
                            byEar={byEar}
                            onTap={onTap}
                            onDragMove={onDragMove}
                            onDragEnd={onDragEnd}
                        />
                    </div>
                )
            })}
        </div>
    )
}

function FilterIcon() {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={2.5}
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
        >
            <path d='M4 5h16l-6 8v5l-4 2v-7L4 5Z' />
        </svg>
    )
}

function PlayIcon() {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden='true'
        >
            <path d='M8 5.14v13.72a1 1 0 0 0 1.5.86l11.04-6.86a1 1 0 0 0 0-1.72L9.5 4.28A1 1 0 0 0 8 5.14Z' />
        </svg>
    )
}

function PauseIcon() {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden='true'
        >
            <rect x='6' y='5' width='4' height='14' rx='1' />
            <rect x='14' y='5' width='4' height='14' rx='1' />
        </svg>
    )
}
