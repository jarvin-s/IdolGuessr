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
import GroupFilterModal from '@/components/filters/GroupFilterModal'
import GameModeModal from '@/components/modals/GameModeModal'
import PauseModal from '@/components/modals/PauseModal'
import AppleMusicCredit from '@/components/music/AppleMusicCredit'
import MusicResultModal from '@/components/music/MusicResultModal'
import MusicRulesModal from '@/components/music/MusicRulesModal'
import MusicStartModal from '@/components/music/MusicStartModal'
import PlaybackControls from '@/components/music/PlaybackControls'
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
    loadMusicStartSeen,
    loadUnshuffledDailyCompletion,
    loadUnshuffledGroups,
    saveMusicStartSeen,
    saveUnshuffledDailyCompletion,
    saveUnshuffledGroups,
} from '@/utils/musicStorage'

const CHECK_PENALTY_SECONDS = 10
const RECENT_SONG_LIMIT = 50

function formatUnshuffledTime(totalSeconds: number) {
    const safe = Math.max(0, totalSeconds)
    const minutes = Math.floor(safe / 60)
    const seconds = safe % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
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
    const [introReady, setIntroReady] = useState(false)
    const [startSeen, setStartSeen] = useState(false)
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

    useEffect(() => {
        setStartSeen(loadMusicStartSeen('unshuffled'))
        setIntroReady(true)
    }, [])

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

    useEffect(() => {
        if (!introReady || mode !== 'daily' || !startSeen) return
        if (started || loading || !song || won) return
        setStarted(true)
        startedAt.current = Date.now()
        elapsedMsRef.current = 0
        setElapsedMs(0)
        setPenaltySeconds(0)
        setFrozenSeconds(null)
        setPaused(false)
        setClockRunning(true)
    }, [introReady, mode, startSeen, started, loading, song, won])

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

                    <PlaybackControls
                        playing={playing}
                        onTogglePlay={playBoard}
                        playAriaLabel='Play the board'
                        stopAriaLabel='Stop preview'
                        volume={volume}
                        onVolumeChange={setVolume}
                        leftSlot={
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
                        }
                    />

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

                    <AppleMusicCredit trackViewUrl={song.trackViewUrl} />

                    <MusicResultModal
                        game='unshuffled'
                        open={won && !resultDismissed}
                        mode={mode}
                        title={song.songName}
                        artist={song.artistName}
                        artworkSlot={<SolvedPicture song={song} />}
                        summary={`Solved in ${formatUnshuffledTime(displaySeconds)} with ${checksUsed} ${checksUsed === 1 ? 'check' : 'checks'}`}
                        dailyCountdown={
                            daily
                                ? {
                                      endAt: daily.endAt,
                                      serverNow: daily.serverNow,
                                  }
                                : null
                        }
                        inHistory={inHistory}
                        loading={songLoading}
                        onNextSong={() => void loadRandomSong()}
                        onPlayAgain={playAgain}
                        onExitHistory={handleExitHistoryMode}
                        onClose={() => setResultDismissed(true)}
                    />
                </GiphyClipProvider>
            )}

            <PauseModal open={paused && !won} onResume={resumeGame} />

            <GameModeModal
                game='unshuffled'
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

            <MusicStartModal
                game='unshuffled'
                open={
                    introReady &&
                    !started &&
                    (mode === 'infinite' || !startSeen)
                }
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
                    if (mode === 'daily') {
                        saveMusicStartSeen('unshuffled')
                        setStartSeen(true)
                    }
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
                <GroupFilterModal
                    game='unshuffled'
                    open={filterOpen}
                    options={artists.map((artist) => ({
                        name: artist.name,
                        count: artist.songCount,
                    }))}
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
            <MusicRulesModal
                game='unshuffled'
                open={showRules}
                mode={mode}
                onClose={() => setShowRules(false)}
            />
        </main>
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

