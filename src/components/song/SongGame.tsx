'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import copy from 'copy-to-clipboard'
import posthog from 'posthog-js'
import GameHeader from '@/components/game/GameHeader'
import SongFilterModal from '@/components/filters/SongFilterModal'
import FeedbackModal from '@/components/modals/FeedbackModal'
import GameModeModal from '@/components/modals/GameModeModal'
import PauseModal from '@/components/modals/PauseModal'
import AppleMusicCredit from '@/components/music/AppleMusicCredit'
import MusicResultModal from '@/components/music/MusicResultModal'
import MusicRulesModal from '@/components/music/MusicRulesModal'
import MusicStartModal from '@/components/music/MusicStartModal'
import MusicToolbar from '@/components/music/MusicToolbar'
import PlaybackControls from '@/components/music/PlaybackControls'
import GuessList from '@/components/song/GuessList'
import SongSearchInput from '@/components/song/SongSearchInput'
import StageBar from '@/components/song/StageBar'
import GuessDistribution from '@/components/stats/GuessDistribution'
import { useSnippetPlayer } from '@/hooks/useSnippetPlayer'
import type { PlayMode } from '@/lib/music'
import {
    deriveStageStatuses,
    getSongCatalog,
    getSongDaily,
    getSongGroups,
    pointsForStage,
    reportSongPreviewFailure,
    SONG_SKIP_LABELS,
    SONG_STAGE_LABELS,
    SONG_STAGES,
    startSongRound,
    submitSongGuess,
    type SongAnswer,
    type SongGroup,
    type SongGuessEntry,
    type SongStreakPayload,
} from '@/lib/song'
import type { SongCatalogItem } from '@/lib/songSearch'
import {
    filterSongCatalog,
    isSongFilterActive,
    resolveSongFilterGroups,
} from '@/lib/songFilter'
import {
    loadGroups,
    loadSongGens,
    loadSongGroupType,
    saveGroups,
    saveSongGens,
    saveSongGroupType,
    type SongGroupType,
} from '@/utils/musicStorage'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    formatGenFilter,
} from '@/utils/genFilter'
import { songShareText } from '@/utils/shareText'

const RECENT_LIMIT = 50
const REVEAL_PREVIEW_SEC = 15

function formatGroupSelection(selected: string[]): string {
    if (selected.length === 0) return 'All groups'
    if (selected.length === 1) return selected[0]
    return `${selected.length} groups`
}

function formatSongFilterLabel(
    groups: string[],
    group: SongGroupType,
    gens: number[]
): string {
    if (groups.length > 0) return formatGroupSelection(groups)
    const parts: string[] = []
    if (group === 'girl-group') parts.push('Girl groups')
    if (group === 'boy-group') parts.push('Boy groups')
    if (gens.length > 0 && gens.length < DEFAULT_INFINITE_GEN_FILTER.length) {
        parts.push(formatGenFilter(gens))
    }
    return parts.length > 0 ? parts.join(' · ') : 'All groups'
}

export default function SongGame({ mode }: { mode: PlayMode }) {
    const router = useRouter()

    const [started, setStarted] = useState(false)
    const [loading, setLoading] = useState(true)
    const [roundLoading, setRoundLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    const [catalog, setCatalog] = useState<SongCatalogItem[]>([])
    const [songGroups, setSongGroups] = useState<SongGroup[]>([])
    const [selectedGroups, setSelectedGroups] = useState<string[]>([])
    const [groupType, setGroupType] = useState<SongGroupType>('both')
    const [gens, setGens] = useState<number[]>(DEFAULT_INFINITE_GEN_FILTER)

    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [clipStartMs, setClipStartMs] = useState(0)
    const [nextPreviewUrl, setNextPreviewUrl] = useState<string | null>(null)

    const [dailyInfo, setDailyInfo] = useState<{
        dailyId: number
        number: number
        endAt: string
        serverNow: string
    } | null>(null)

    const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing')
    const [stage, setStage] = useState(1)
    const [guesses, setGuesses] = useState<SongGuessEntry[]>([])
    const [answer, setAnswer] = useState<SongAnswer | null>(null)
    const [streak, setStreak] = useState<SongStreakPayload | null>(null)

    // Infinite session stats
    const [sessionPoints, setSessionPoints] = useState(0)
    const [sessionStreak, setSessionStreak] = useState(0)
    const recentTrackIds = useRef<number[]>([])

    // Modals & UI flags
    const [modeOpen, setModeOpen] = useState(false)
    const [filterOpen, setFilterOpen] = useState(false)
    const [showRules, setShowRules] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [paused, setPaused] = useState(false)
    const [resultDismissed, setResultDismissed] = useState(false)
    const [copied, setCopied] = useState(false)
    const [hasPlayedFirstClip, setHasPlayedFirstClip] = useState(false)
    const failureReportedRef = useRef<string | null>(null)

    const handlePreviewLoadError = useCallback(() => {
        if (!previewUrl || failureReportedRef.current === previewUrl) return
        failureReportedRef.current = previewUrl
        void reportSongPreviewFailure(
            mode,
            resolveSongFilterGroups(songGroups, {
                groups: selectedGroups,
                group: groupType,
                gens,
            })
        )
            .then((res) => {
                if ('preview_url' in res && res.preview_url) {
                    setPreviewUrl(res.preview_url)
                    setClipStartMs(res.clip_start_ms ?? 0)
                    setNextPreviewUrl(res.next?.preview_url ?? null)
                    setStatus('playing')
                    setStage(1)
                    setGuesses([])
                    setAnswer(null)
                }
            })
            .catch(() => {
                setError('Could not load the song preview. Please try again.')
            })
    }, [mode, previewUrl, selectedGroups, songGroups, groupType, gens])

    const {
        playRange,
        preload,
        position,
        stop,
        unlock,
        playing,
        volume,
        setVolume,
    } = useSnippetPlayer(previewUrl, {
        stopWhenHidden: true,
        onLoadError: handlePreviewLoadError,
    })

    // Pause when tab hides during an active round
    useEffect(() => {
        const onVisibility = () => {
            if (document.hidden && started && status === 'playing') {
                setPaused(true)
            }
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () =>
            document.removeEventListener('visibilitychange', onVisibility)
    }, [started, status])

    // Preload next infinite song after the first clip of the current round has played
    useEffect(() => {
        if (mode === 'infinite' && hasPlayedFirstClip && nextPreviewUrl) {
            preload(nextPreviewUrl)
        }
    }, [mode, hasPlayedFirstClip, nextPreviewUrl, preload])

    const songFilter = useMemo(
        () => ({
            groups: selectedGroups,
            group: groupType,
            gens,
        }),
        [selectedGroups, groupType, gens]
    )
    const activeGroups = useMemo(
        () => resolveSongFilterGroups(songGroups, songFilter),
        [songGroups, songFilter]
    )

    const loadInfiniteRound = useCallback(
        async (groupsOverride?: string[]) => {
            const roundGroups = groupsOverride ?? activeGroups
            setRoundLoading(true)
            setError('')
            stop()
            try {
                const round = await startSongRound(
                    roundGroups,
                    recentTrackIds.current
                )
                setPreviewUrl(round.preview_url)
                setClipStartMs(round.clip_start_ms ?? 0)
                setNextPreviewUrl(round.next?.preview_url ?? null)
                setStatus('playing')
                setStage(1)
                setGuesses([])
                setAnswer(null)
                setResultDismissed(false)
                setHasPlayedFirstClip(false)
                failureReportedRef.current = null
                if (catalog.length === 0) {
                    const items = await getSongCatalog(round.catalog_version)
                    setCatalog(items)
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : 'Could not start a new Song round.'
                )
            } finally {
                setRoundLoading(false)
            }
        },
        [activeGroups, stop, catalog.length]
    )

    // Initial load
    useEffect(() => {
        let cancelled = false
        setLoading(true)
        setError('')

        void (async () => {
            try {
                if (mode === 'daily') {
                    const daily = await getSongDaily()
                    if (cancelled) return
                    setDailyInfo({
                        dailyId: daily.daily_id,
                        number: daily.number,
                        endAt: daily.end_at,
                        serverNow: daily.server_now,
                    })
                    setPreviewUrl(daily.preview_url)
                    setClipStartMs(daily.clip_start_ms ?? 0)
                    setStatus(daily.state.status)
                    setStage(daily.state.stage)
                    setGuesses(daily.state.guesses ?? [])
                    setAnswer(daily.answer ?? null)
                    if (
                        daily.state.status === 'won' ||
                        daily.state.status === 'lost'
                    ) {
                        setStarted(true)
                    }
                    const items = await getSongCatalog(daily.catalog_version)
                    if (!cancelled) setCatalog(items)
                } else {
                    const groups = await getSongGroups()
                    if (cancelled) return
                    const savedGroups = loadGroups('song')
                    const known = new Set(groups.map((group) => group.name))
                    const validGroups =
                        groups.length > 0
                            ? savedGroups.filter((name) => known.has(name))
                            : savedGroups
                    if (validGroups.length !== savedGroups.length) {
                        saveGroups('song', validGroups)
                    }
                    const savedGroupType = loadSongGroupType()
                    const savedGens = loadSongGens()
                    setSongGroups(groups)
                    setSelectedGroups(validGroups)
                    setGroupType(savedGroupType)
                    setGens(savedGens)
                    const round = await startSongRound(
                        resolveSongFilterGroups(groups, {
                            groups: validGroups,
                            group: savedGroupType,
                            gens: savedGens,
                        }),
                        []
                    )
                    if (cancelled) return
                    setPreviewUrl(round.preview_url)
                    setClipStartMs(round.clip_start_ms ?? 0)
                    setNextPreviewUrl(round.next?.preview_url ?? null)
                    setStatus('playing')
                    setStage(1)
                    setGuesses([])
                    setAnswer(null)
                    const items = await getSongCatalog(round.catalog_version)
                    if (!cancelled) setCatalog(items)
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Could not load Song mode.'
                    )
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        })()

        return () => {
            cancelled = true
        }
    }, [mode])

    const excludedIds = useMemo(() => {
        const set = new Set<number>()
        for (const g of guesses) {
            if (typeof g.track_id === 'number') set.add(g.track_id)
        }
        return set
    }, [guesses])

    const guessCatalog = useMemo(() => {
        if (mode !== 'infinite') return catalog
        return filterSongCatalog(catalog, songFilter)
    }, [catalog, mode, songFilter])

    const stageStatuses = useMemo(() => deriveStageStatuses(guesses), [guesses])
    const currentDuration = SONG_STAGES[Math.min(Math.max(stage, 1), 5) - 1]
    const clipStartSec = clipStartMs / 1000

    const handleTogglePlay = useCallback(() => {
        if (playing) {
            stop()
            return
        }
        setHasPlayedFirstClip(true)
        playRange(clipStartSec, currentDuration, clipStartMs === 0)
    }, [playing, stop, playRange, clipStartSec, currentDuration, clipStartMs])

    const handlePlayRevealPreview = useCallback(() => {
        if (playing) {
            stop()
            return
        }
        playRange(clipStartSec, REVEAL_PREVIEW_SEC, clipStartMs === 0)
    }, [playing, stop, playRange, clipStartSec, clipStartMs])

    const recordCompletedTrack = useCallback(
        (res: {
            status: 'playing' | 'won' | 'lost'
            stage: number
            guesses: SongGuessEntry[]
        }) => {
            if (res.status === 'won' || res.status === 'lost') {
                const lastCorrect = res.guesses.find(
                    (g) => g.type === 'correct'
                )
                if (typeof lastCorrect?.track_id === 'number') {
                    recentTrackIds.current = [
                        lastCorrect.track_id,
                        ...recentTrackIds.current.filter(
                            (id) => id !== lastCorrect.track_id
                        ),
                    ].slice(0, RECENT_LIMIT)
                }
                const pts = res.status === 'won' ? pointsForStage(res.stage) : 0
                if (mode === 'infinite') {
                    if (res.status === 'won') {
                        setSessionPoints((p) => p + pts)
                        setSessionStreak((s) => s + 1)
                    } else {
                        setSessionStreak(0)
                    }
                }
                try {
                    posthog.capture('song_game_round_completed', {
                        mode,
                        won: res.status === 'won',
                        stage: res.stage,
                        points: pts,
                    })
                } catch {
                    // Ignore analytics errors.
                }
            }
        },
        [mode]
    )

    const handleGuess = useCallback(
        async (item: SongCatalogItem) => {
            if (status !== 'playing' || submitting) return
            setSubmitting(true)
            stop()
            try {
                const res = await submitSongGuess(mode, item.id)
                setStatus(res.status)
                setStage(res.stage)
                setGuesses(res.guesses)
                if (res.streak) setStreak(res.streak)
                if (res.answer) setAnswer(res.answer)
                recordCompletedTrack(res)
                if (res.status === 'won' || res.status === 'lost') {
                    playRange(clipStartSec, REVEAL_PREVIEW_SEC, clipStartMs === 0)
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : 'Could not submit guess.'
                )
            } finally {
                setSubmitting(false)
            }
        },
        [
            status,
            submitting,
            stop,
            mode,
            recordCompletedTrack,
            playRange,
            clipStartSec,
            clipStartMs,
        ]
    )

    const handleSkip = useCallback(async () => {
        if (status !== 'playing' || submitting) return
        stop()

        // Optimistic UI update before server replies
        const prevStage = stage
        const prevGuesses = guesses
        const optimisticGuesses: SongGuessEntry[] = [
            ...guesses,
            { type: 'skip', stage: prevStage },
        ]
        setGuesses(optimisticGuesses)
        if (prevStage < 5) {
            setStage(prevStage + 1)
        }

        try {
            posthog.capture('song_game_round_skipped', {
                mode,
                stage: prevStage,
            })
        } catch {
            // Ignore analytics errors.
        }

        setSubmitting(true)
        try {
            const res = await submitSongGuess(mode, null)
            setStatus(res.status)
            setStage(res.stage)
            setGuesses(res.guesses)
            if (res.streak) setStreak(res.streak)
            if (res.answer) setAnswer(res.answer)
            recordCompletedTrack(res)
            if (res.status === 'lost') {
                playRange(clipStartSec, REVEAL_PREVIEW_SEC, clipStartMs === 0)
            }
        } catch (err) {
            setStage(prevStage)
            setGuesses(prevGuesses)
            setError(
                err instanceof Error ? err.message : 'Could not skip stage.'
            )
        } finally {
            setSubmitting(false)
        }
    }, [
        status,
        submitting,
        stop,
        stage,
        guesses,
        mode,
        recordCompletedTrack,
        playRange,
        clipStartSec,
        clipStartMs,
    ])

    const handleApplyFilters = useCallback(
        (next: {
            groups: string[]
            group: SongGroupType
            gens: number[]
        }) => {
            setFilterOpen(false)
            setSelectedGroups(next.groups)
            setGroupType(next.group)
            setGens(next.gens)
            saveGroups('song', next.groups)
            saveSongGroupType(next.group)
            saveSongGens(next.gens)
            void loadInfiniteRound(
                resolveSongFilterGroups(songGroups, next)
            )
        },
        [loadInfiniteRound, songGroups]
    )

    const handleShare = useCallback(() => {
        const text = songShareText(
            stageStatuses,
            status === 'won' ? stage : null,
            dailyInfo?.number ?? null
        )
        copy(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
    }, [stageStatuses, status, stage, dailyInfo?.number])

    const finished = status === 'won' || status === 'lost'
    const resultSummary =
        status === 'won'
            ? `Got it at ${SONG_STAGE_LABELS[Math.min(Math.max(stage, 1), 5) - 1]}`
            : 'Missed it'

    return (
        <main className='min-h-screen pb-16'>
            <div className='mx-auto w-full sm:max-w-md'>
                <GameHeader
                    timer=''
                    gameMode='song'
                    onGameModeChange={() => setModeOpen(true)}
                    showModeToggle={false}
                    onShowHelp={() => setShowRules(true)}
                    onShowFeedback={() => setShowFeedback(true)}
                    currentStreak={
                        mode === 'infinite'
                            ? sessionStreak
                            : streak?.current_streak
                    }
                />
            </div>

            <div className='mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-5 px-4'>
                <div className='text-center'>
                    <h1 className='text-2xl font-bold tracking-tight'>
                        Song{mode === 'daily' && dailyInfo ? ` #${dailyInfo.number}` : ''}
                    </h1>
                    {mode === 'infinite' && (
                        <p className='mt-1 text-sm text-gray-500 dark:text-zinc-400'>
                            Points:{' '}
                            <span className='font-bold text-gray-900 dark:text-zinc-100'>
                                {sessionPoints}
                            </span>{' '}
                            · Streak:{' '}
                            <span className='font-bold text-pink-600 dark:text-pink-400'>
                                {sessionStreak}
                            </span>
                        </p>
                    )}
                </div>

                <MusicToolbar
                    mode={mode}
                    onOpenModePicker={() => setModeOpen(true)}
                    onOpenFilter={
                        mode === 'infinite'
                            ? () => setFilterOpen(true)
                            : undefined
                    }
                    filterActive={isSongFilterActive(songFilter)}
                    onRandomSong={
                        mode === 'infinite'
                            ? () => void loadInfiniteRound()
                            : undefined
                    }
                    loading={roundLoading}
                />

                {error && (
                    <div className='w-full rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-center text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'>
                        {error}
                    </div>
                )}

                <StageBar
                    stage={stage}
                    statuses={stageStatuses}
                    playing={playing}
                    getPosition={position}
                />

                {/* Play stays above the input so the mobile keyboard never covers it */}
                <PlaybackControls
                    playing={playing}
                    onTogglePlay={
                        finished ? handlePlayRevealPreview : handleTogglePlay
                    }
                    playAriaLabel={
                        finished
                            ? 'Play song preview'
                            : `Play ${SONG_STAGE_LABELS[stage - 1]} clip`
                    }
                    stopAriaLabel='Stop clip'
                    volume={volume}
                    onVolumeChange={setVolume}
                    disabled={!previewUrl || loading || roundLoading}
                    largePlayButton
                    className='flex items-center justify-center gap-4'
                />

                {!finished ? (
                    <div className='flex w-full flex-col gap-2.5'>
                        <SongSearchInput
                            catalog={guessCatalog}
                            excludedIds={excludedIds}
                            disabled={!started || loading || roundLoading}
                            submitting={submitting}
                            onSubmit={(item) => void handleGuess(item)}
                        />
                        <button
                            type='button'
                            onClick={() => void handleSkip()}
                            disabled={
                                !started ||
                                loading ||
                                roundLoading ||
                                submitting
                            }
                            className='w-full cursor-pointer rounded-full border-2 border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800'
                        >
                            {SONG_SKIP_LABELS[Math.min(Math.max(stage, 1), 5) - 1]}
                        </button>
                    </div>
                ) : (
                    <button
                        type='button'
                        onClick={() => setResultDismissed(false)}
                        className='w-full cursor-pointer rounded-full bg-pink-600 py-3 font-semibold text-white transition-colors hover:bg-pink-700'
                    >
                        View result
                    </button>
                )}

                <GuessList guesses={guesses} />

                <AppleMusicCredit
                    trackViewUrl={finished ? answer?.track_view_url : null}
                    className='mt-2 text-center text-xs text-gray-500 dark:text-zinc-500'
                />
            </div>

            {finished && answer && (
                <MusicResultModal
                    game='song'
                    open={!resultDismissed}
                    mode={mode}
                    title={answer.title}
                    artist={answer.artist}
                    artworkUrl={answer.artwork_url}
                    summary={
                        mode === 'infinite' && status === 'won'
                            ? `${resultSummary} (+${pointsForStage(stage)} pts)`
                            : resultSummary
                    }
                    extraContent={
                        <div className='mt-4 space-y-4'>
                            <button
                                type='button'
                                onClick={handlePlayRevealPreview}
                                className='w-full cursor-pointer rounded-full bg-gray-100 py-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                            >
                                {playing
                                    ? 'Stop preview'
                                    : 'Play 15s preview'}
                            </button>

                            {mode === 'daily' && (
                                <button
                                    type='button'
                                    onClick={handleShare}
                                    className='w-full cursor-pointer rounded-full bg-pink-600 py-3 font-semibold text-white transition-colors hover:bg-pink-700'
                                >
                                    {copied ? 'Copied!' : 'Share result'}
                                </button>
                            )}

                            {mode === 'daily' &&
                                streak &&
                                streak.total_wins > 0 && (
                                    <div className='pt-2'>
                                        <GuessDistribution
                                            counts={streak.guess_distribution}
                                            labels={SONG_STAGE_LABELS}
                                            wins={streak.total_wins}
                                            highlightIndex={
                                                status === 'won' ? stage : null
                                            }
                                        />
                                    </div>
                                )}

                            <AppleMusicCredit
                                trackViewUrl={answer.track_view_url}
                                className='text-center text-xs text-gray-500 dark:text-zinc-500'
                            />
                        </div>
                    }
                    dailyCountdown={
                        mode === 'daily' && dailyInfo
                            ? {
                                  endAt: dailyInfo.endAt,
                                  serverNow: dailyInfo.serverNow,
                              }
                            : null
                    }
                    loading={roundLoading}
                    onNextSong={
                        mode === 'infinite'
                            ? () => void loadInfiniteRound()
                            : undefined
                    }
                    onClose={() => setResultDismissed(true)}
                />
            )}

            <PauseModal
                open={paused && !finished}
                onResume={() => setPaused(false)}
            />

            <GameModeModal
                game='song'
                open={modeOpen}
                active={mode}
                onClose={() => setModeOpen(false)}
                onDaily={() => {
                    setModeOpen(false)
                    if (mode !== 'daily') router.push('/song')
                }}
                onUnlimited={() => {
                    setModeOpen(false)
                    if (mode !== 'infinite') router.push('/song/infinite')
                }}
            />

            <MusicStartModal
                game='song'
                open={!started && !finished}
                mode={mode}
                loading={loading || roundLoading}
                error={error}
                groupLabel={formatSongFilterLabel(
                    selectedGroups,
                    groupType,
                    gens
                )}
                onChooseGroups={
                    mode === 'infinite' ? () => setFilterOpen(true) : undefined
                }
                onStart={() => {
                    setStarted(true)
                    void unlock()
                }}
            />

            {mode === 'infinite' && (
                <SongFilterModal
                    open={filterOpen}
                    options={songGroups}
                    value={{
                        groups: selectedGroups,
                        group: groupType,
                        gens,
                    }}
                    onClose={() => setFilterOpen(false)}
                    onConfirm={handleApplyFilters}
                />
            )}

            <FeedbackModal
                isOpen={showFeedback}
                onClose={() => setShowFeedback(false)}
                onBack={() => setShowFeedback(false)}
            />
            <MusicRulesModal
                game='song'
                open={showRules}
                mode={mode}
                onClose={() => setShowRules(false)}
            />
        </main>
    )
}
