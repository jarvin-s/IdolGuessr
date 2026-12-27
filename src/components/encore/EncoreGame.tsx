'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import copy from 'copy-to-clipboard'
import posthog from 'posthog-js'
import GameHeader from '@/components/game/GameHeader'
import EncoreFilterModal from '@/components/filters/EncoreFilterModal'
import FeedbackModal from '@/components/modals/FeedbackModal'
import AppleMusicCredit from '@/components/music/AppleMusicCredit'
import MusicResultModal from '@/components/music/MusicResultModal'
import MusicRulesModal from '@/components/music/MusicRulesModal'
import MusicStartModal from '@/components/music/MusicStartModal'
import MusicToolbar from '@/components/music/MusicToolbar'
import PlaybackControls from '@/components/music/PlaybackControls'
import GuessList from '@/components/encore/GuessList'
import EncoreSearchInput from '@/components/encore/EncoreSearchInput'
import StageBar from '@/components/encore/StageBar'
import GuessDistribution from '@/components/stats/GuessDistribution'
import { useSnippetPlayer } from '@/hooks/useSnippetPlayer'
import type { PlayMode } from '@/lib/music'
import { getEncoreStreak, subscribePlayer } from '@/lib/player'
import {
    deriveStageStatuses,
    getEncoreCatalog,
    getEncoreDaily,
    getEncoreGroups,
    pointsForStage,
    reportEncorePreviewFailure,
    ENCORE_SKIP_LABELS,
    ENCORE_STAGE_LABELS,
    ENCORE_STAGES,
    startEncoreRound,
    submitEncoreGuess,
    type EncoreAnswer,
    type EncoreGroup,
    type EncoreGuessEntry,
    type EncoreStreakPayload,
} from '@/lib/encore'
import type { EncoreCatalogItem } from '@/lib/encoreSearch'
import {
    filterEncoreCatalog,
    isEncoreFilterActive,
    resolveEncoreFilterGroups,
} from '@/lib/encoreFilter'
import {
    loadGroups,
    loadEncoreGens,
    loadEncoreGroupType,
    loadMusicStartSeen,
    saveGroups,
    saveEncoreGens,
    saveEncoreGroupType,
    saveMusicStartSeen,
    type EncoreGroupType,
} from '@/utils/musicStorage'
import { DEFAULT_INFINITE_GEN_FILTER } from '@/utils/genFilter'
import { encoreShareText } from '@/utils/shareText'

const RECENT_LIMIT = 50
const REVEAL_PREVIEW_SEC = 15

export default function EncoreGame({ mode }: { mode: PlayMode }) {
    const [started, setStarted] = useState(mode === 'infinite')
    const [introReady, setIntroReady] = useState(mode === 'infinite')
    const [loading, setLoading] = useState(true)
    const [roundLoading, setRoundLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    const [catalog, setCatalog] = useState<EncoreCatalogItem[]>([])
    const [encoreGroups, setEncoreGroups] = useState<EncoreGroup[]>([])
    const [selectedGroups, setSelectedGroups] = useState<string[]>([])
    const [groupType, setGroupType] = useState<EncoreGroupType>('both')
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
    const [guesses, setGuesses] = useState<EncoreGuessEntry[]>([])
    const [answer, setAnswer] = useState<EncoreAnswer | null>(null)
    const [streak, setStreak] = useState<EncoreStreakPayload | null>(null)

    // Infinite session stats
    const [sessionPoints, setSessionPoints] = useState(0)
    const recentTrackIds = useRef<number[]>([])

    // Load the saved streak, and follow it when the player overview changes
    useEffect(() => {
        const sync = () => setStreak(getEncoreStreak(mode))
        sync()
        return subscribePlayer(sync)
    }, [mode])

    useEffect(() => {
        if (mode !== 'daily') return
        if (loadMusicStartSeen('encore')) setStarted(true)
        setIntroReady(true)
    }, [mode])

    // Modals & UI flags
    const [filterOpen, setFilterOpen] = useState(false)
    const [showRules, setShowRules] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [resultDismissed, setResultDismissed] = useState(false)
    const [copied, setCopied] = useState(false)
    const [hasPlayedFirstClip, setHasPlayedFirstClip] = useState(false)
    const failureReportedRef = useRef<string | null>(null)

    const handlePreviewLoadError = useCallback(() => {
        if (!previewUrl || failureReportedRef.current === previewUrl) return
        failureReportedRef.current = previewUrl
        void reportEncorePreviewFailure(
            mode,
            resolveEncoreFilterGroups(encoreGroups, {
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
    }, [mode, previewUrl, selectedGroups, encoreGroups, groupType, gens])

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

    // Preload next infinite song after the first clip of the current round has played
    useEffect(() => {
        if (mode === 'infinite' && hasPlayedFirstClip && nextPreviewUrl) {
            preload(nextPreviewUrl)
        }
    }, [mode, hasPlayedFirstClip, nextPreviewUrl, preload])

    const encoreFilter = useMemo(
        () => ({
            groups: selectedGroups,
            group: groupType,
            gens,
        }),
        [selectedGroups, groupType, gens]
    )
    const activeGroups = useMemo(
        () => resolveEncoreFilterGroups(encoreGroups, encoreFilter),
        [encoreGroups, encoreFilter]
    )

    const loadInfiniteRound = useCallback(
        async (groupsOverride?: string[]) => {
            const roundGroups = groupsOverride ?? activeGroups
            setRoundLoading(true)
            setError('')
            stop()
            try {
                const round = await startEncoreRound(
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
                    const items = await getEncoreCatalog(round.catalog_version)
                    setCatalog(items)
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : 'Could not start a new Encore round.'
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
                    const daily = await getEncoreDaily()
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
                    const items = await getEncoreCatalog(daily.catalog_version)
                    if (!cancelled) setCatalog(items)
                } else {
                    const groups = await getEncoreGroups()
                    if (cancelled) return
                    const savedGroups = loadGroups('encore')
                    const known = new Set(groups.map((group) => group.name))
                    const validGroups =
                        groups.length > 0
                            ? savedGroups.filter((name) => known.has(name))
                            : savedGroups
                    if (validGroups.length !== savedGroups.length) {
                        saveGroups('encore', validGroups)
                    }
                    const savedGroupType = loadEncoreGroupType()
                    const savedGens = loadEncoreGens()
                    setEncoreGroups(groups)
                    setSelectedGroups(validGroups)
                    setGroupType(savedGroupType)
                    setGens(savedGens)
                    const round = await startEncoreRound(
                        resolveEncoreFilterGroups(groups, {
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
                    const items = await getEncoreCatalog(round.catalog_version)
                    if (!cancelled) setCatalog(items)
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Could not load Encore.'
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
        return filterEncoreCatalog(catalog, encoreFilter)
    }, [catalog, mode, encoreFilter])

    const stageStatuses = useMemo(() => deriveStageStatuses(guesses), [guesses])
    const currentDuration = ENCORE_STAGES[Math.min(Math.max(stage, 1), 5) - 1]
    const clipStartSec = clipStartMs / 1000

    const handleTogglePlay = useCallback(() => {
        if (playing) {
            stop()
            return
        }
        setHasPlayedFirstClip(true)
        void unlock()
        playRange(clipStartSec, currentDuration, clipStartMs === 0)
    }, [
        playing,
        stop,
        unlock,
        playRange,
        clipStartSec,
        currentDuration,
        clipStartMs,
    ])

    const handlePlayRevealPreview = useCallback(() => {
        if (playing) {
            stop()
            return
        }
        void unlock()
        playRange(clipStartSec, REVEAL_PREVIEW_SEC, clipStartMs === 0)
    }, [playing, stop, unlock, playRange, clipStartSec, clipStartMs])

    const recordCompletedTrack = useCallback(
        (res: {
            status: 'playing' | 'won' | 'lost'
            stage: number
            guesses: EncoreGuessEntry[]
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
                if (mode === 'infinite' && res.status === 'won') {
                    setSessionPoints((p) => p + pts)
                }
                try {
                    posthog.capture('encore_game_round_completed', {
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
        async (item: EncoreCatalogItem) => {
            if (status !== 'playing' || submitting) return
            setSubmitting(true)
            stop()
            try {
                const res = await submitEncoreGuess(mode, item.id)
                setStatus(res.status)
                setStage(res.stage)
                setGuesses(res.guesses)
                if (res.streak) setStreak(res.streak)
                if (res.answer) setAnswer(res.answer)
                recordCompletedTrack(res)
                if (res.status === 'won' || res.status === 'lost') {
                    playRange(
                        clipStartSec,
                        REVEAL_PREVIEW_SEC,
                        clipStartMs === 0
                    )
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
        const optimisticGuesses: EncoreGuessEntry[] = [
            ...guesses,
            { type: 'skip', stage: prevStage },
        ]
        setGuesses(optimisticGuesses)
        if (prevStage < 5) {
            setStage(prevStage + 1)
        }

        try {
            posthog.capture('encore_game_round_skipped', {
                mode,
                stage: prevStage,
            })
        } catch {
            // Ignore analytics errors.
        }

        setSubmitting(true)
        try {
            const res = await submitEncoreGuess(mode, null)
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
        (next: { groups: string[]; group: EncoreGroupType; gens: number[] }) => {
            setFilterOpen(false)
            setSelectedGroups(next.groups)
            setGroupType(next.group)
            setGens(next.gens)
            saveGroups('encore', next.groups)
            saveEncoreGroupType(next.group)
            saveEncoreGens(next.gens)
            void loadInfiniteRound(resolveEncoreFilterGroups(encoreGroups, next))
        },
        [loadInfiniteRound, encoreGroups]
    )

    const handleShare = useCallback(() => {
        const text = encoreShareText(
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
            ? `Got it at ${ENCORE_STAGE_LABELS[Math.min(Math.max(stage, 1), 5) - 1]}`
            : 'Missed it'

    return (
        <main className='min-h-screen pb-16'>
            <div className='mx-auto w-full sm:max-w-md'>
                <GameHeader
                    timer=''
                    gameMode='encore'
                    onGameModeChange={() => {}}
                    showModeToggle={false}
                    onShowHelp={() => setShowRules(true)}
                    onShowFeedback={() => setShowFeedback(true)}
                    currentStreak={streak?.current_streak ?? 0}
                />
            </div>

            <div className='mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-5 px-4'>
                <div className='text-center'>
                    <h1 className='text-2xl font-bold tracking-tight'>
                        Encore
                        {mode === 'daily' && dailyInfo
                            ? ` #${dailyInfo.number}`
                            : ''}
                    </h1>
                    {mode === 'infinite' && (
                        <p className='mt-1 text-sm text-gray-500 dark:text-zinc-400'>
                            Points:{' '}
                            <span className='font-bold text-pink-600 dark:text-pink-400'>
                                {sessionPoints}
                            </span>
                        </p>
                    )}
                </div>

                {mode === 'infinite' && (
                    <MusicToolbar
                        mode={mode}
                        onOpenFilter={() => setFilterOpen(true)}
                        filterActive={isEncoreFilterActive(encoreFilter)}
                    />
                )}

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
                            : `Play ${ENCORE_STAGE_LABELS[stage - 1]} clip`
                    }
                    stopAriaLabel='Stop clip'
                    volume={volume}
                    onVolumeChange={setVolume}
                    disabled={!previewUrl || loading || roundLoading}
                    largePlayButton
                    playButtonClassName='bg-pink-600 text-white hover:bg-pink-700'
                    className='flex items-center justify-center gap-4'
                />

                {!finished ? (
                    <div className='flex w-full flex-col gap-2.5'>
                        <EncoreSearchInput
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
                            {
                                ENCORE_SKIP_LABELS[
                                    Math.min(Math.max(stage, 1), 5) - 1
                                ]
                            }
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
                    game='encore'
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
                                {playing ? 'Stop preview' : 'Play 15s preview'}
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
                                            labels={ENCORE_STAGE_LABELS}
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

            {mode === 'daily' && (
                <MusicStartModal
                    game='encore'
                    open={introReady && !started && !finished}
                    mode={mode}
                    loading={loading || roundLoading}
                    error={error}
                    onStart={() => {
                        saveMusicStartSeen('encore')
                        setStarted(true)
                        void unlock()
                    }}
                />
            )}

            {mode === 'infinite' && (
                <EncoreFilterModal
                    open={filterOpen}
                    options={encoreGroups}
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
                game='encore'
                open={showRules}
                mode={mode}
                onClose={() => setShowRules(false)}
            />
        </main>
    )
}
