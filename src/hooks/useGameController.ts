'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { usePathname } from 'next/navigation'
import posthog from 'posthog-js'
import {
    clearRunEnded,
    getFocusedVisualSlot,
    getSavedVisualFilters,
    getUnfinishedVisualRuns,
    getVisualResumeSlot,
    giveUpVisualRound,
    setFocusedVisualSlot,
    visualGameOverSuppressed,
    playerReady,
    subscribePlayer,
    focusIssuedIdol,
    consumeRoundHint,
    consumeRoundSkip,
    endedRunStreak,
    getProfile,
    judgeDailyGuess,
    judgeRoundGuess,
    markRunEnded,
    readActiveRound,
    prepareVisualNextIdol,
    refreshOverview,
    releaseRound,
    runAwaitingPlayAgain,
    savePlayerSettings,
    takeUnlimitedImages,
    type GuessVerdict,
    type RoundGuessFailure,
} from '@/lib/player'
import {
    issuedQueueNeedsBind,
    lostRoundNeedsFreshBind,
    playAgainBindsNewRound,
} from '@/lib/roundRestart'
import {
    getDailyImage,
    type CurrentDaily,
    type DailyImage as DailyRow,
    getImageUrl,
    matchesVisualGroupFilter,
    trackUnlimitedGame,
    resetGuessTimer,
    clearSeenIdols,
} from '@/lib/supabase'
import { useGameProgress } from '@/hooks/useGameProgress'
import { useUnlimitedStats } from '@/components/stats/UserStats'
import { encodeIdolName, decodeIdolName, visibleIdolName } from '@/utils/encoding'
import {
    emptyGuesses,
    getDifficultyConfig,
    saveDifficulty,
    loadSavedImageMode,
    saveImageMode,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    isValidInfiniteGenFilter,
} from '@/utils/genFilter'
import idolNames from '@/data/idolNames.json'

function restoredHints(
    saved: { hintsRemaining?: number; hintUsed?: boolean } | null | undefined,
    hintCount: number
): number {
    if (!saved) return hintCount
    if (typeof saved.hintsRemaining === 'number') return saved.hintsRemaining
    if (saved.hintUsed) return 0
    return hintCount
}

const idolNamesSet = new Set(
    idolNames.map((name: string) => name.toUpperCase())
)

const posthogConfigured = Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
        process.env.NEXT_PUBLIC_POSTHOG_HOST
)

export function useGameController(
    initialDaily?: CurrentDaily | null,
    suspendInput = false
) {
    const pathname = usePathname()
    const suspendInputRef = useRef(suspendInput)
    suspendInputRef.current = suspendInput
    const [gameMode, setGameMode] = useState<'daily' | 'unlimited'>('daily')
    const [currentGuess, setCurrentGuess] = useState('')
    const [lastIncorrectGuess, setLastIncorrectGuess] = useState('')
    const [dailyImage, setDailyImage] = useState<DailyRow | null>(initialDaily ?? null)
    const [isLoading, setIsLoading] = useState(!initialDaily)
    const [isAnimating, setIsAnimating] = useState(false)
    const [correctAnswer, setCorrectAnswer] = useState(initialDaily?.name?.toUpperCase() ?? '')
    const seededDailyRef = useRef(false)
    const [showConfetti, setShowConfetti] = useState(false)
    const [showStats, setShowStats] = useState(false)
    const [showHelp, setShowHelp] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [showWinModal, setShowWinModal] = useState(false)
    const [windowDimensions, setWindowDimensions] = useState({
        width: 0,
        height: 0,
    })
    const [prefetchedImages, setPrefetchedImages] = useState<DailyRow[]>([])
    const [currentImageIndex, setCurrentImageIndex] = useState(0)
    const [showStreakPopup, setShowStreakPopup] = useState(false)
    const [streakMilestone, setStreakMilestone] = useState(0)
    const lastStreakMilestoneRef = useRef(0)
    const [showGameOver, setShowGameOver] = useState(false)
    const [poolExhausted, setPoolExhausted] = useState(false)
    const poolExhaustedRef = useRef(false)
    const advancingRef = useRef(false)
    const [lostStreak, setLostStreak] = useState(0)
    const isSwitchingModeRef = useRef(false)
    const [difficulty, setDifficulty] = useState<InfiniteDifficulty>('normal')
    const [imageMode, setImageModeState] = useState<ImageMode>('pixelated')
    const setImageMode = useCallback((mode: ImageMode) => {
        setImageModeState(mode)
        if (playerReady()) saveImageMode(mode)
    }, [])
    useEffect(() => {
        const sync = () => {
            if (!playerReady()) return
            setImageModeState(loadSavedImageMode())
        }
        sync()
        return subscribePlayer(sync)
    }, [])
    const {
        maxGuesses,
        hints: hintCount,
        skips: skipCount,
    } = getDifficultyConfig(difficulty)
    const [skipsRemaining, setSkipsRemaining] = useState(skipCount)
    const [hintsRemaining, setHintsRemaining] = useState(hintCount)
    const [hintUsedOnIdol, setHintUsedOnIdol] = useState<string | null>(null)
    const hasTrackedCurrentGame = useRef(false)
    const guessInFlightRef = useRef(false)
    const [groupFilter, setGroupFilter] = useState<
        'boy-group' | 'girl-group' | 'both'
    >('both')
    const [genFilter, setGenFilter] = useState<number[]>(
        DEFAULT_INFINITE_GEN_FILTER
    )
    const [disabledLetters, setDisabledLetters] = useState<Set<string>>(
        new Set()
    )
    const [notInList, setNotInList] = useState(false)
    const [roundNotice, setRoundNotice] = useState<string | null>(null)
    const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const restartingRef = useRef(false)
    const showRoundNotice = useCallback((message: string) => {
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
        setRoundNotice(message)
        noticeTimerRef.current = setTimeout(() => {
            setRoundNotice(null)
            noticeTimerRef.current = null
        }, 2500)
    }, [])

    const {
        guesses,
        setGuesses,
        gameWon,
        setGameWon,
        gameLost,
        setGameLost,
        todayCompleted,
        todayCompletionData,
        stats,
        statsLoaded,
        handleGameWin,
        handleGameLoss,
        saveProgress,
        saveGuessAttempt,
        loadGuessAttempts,
    } = useGameProgress(dailyImage, correctAnswer, gameMode)

    const unlimitedStats = useUnlimitedStats(difficulty, imageMode)
    const [guessNames, setGuessNames] = useState<string[]>([])

    const [timer, setTimer] = useState('00:00:00')
    const serverOffsetRef = useRef<number>(0)
    const tickIntervalRef = useRef<number | null>(null)
    const flipTimeoutRef = useRef<number | null>(null)
    const flipNowRef = useRef<(() => Promise<void>) | null>(null)
    const scheduleCountdownAndFlipRef = useRef<
        ((endAtISO: string) => void) | null
    >(null)
    const loadCurrentRef = useRef<(() => Promise<void>) | null>(null)
    const loadUnlimitedRefFunc = useRef<
        | ((
              filterOverride?: 'boy-group' | 'girl-group' | 'both',
              genFilterOverride?: number[],
              difficultyOverride?: InfiniteDifficulty,
              imageModeOverride?: ImageMode
          ) => Promise<void>)
        | null
    >(null)

    const remainingGuesses = guesses.filter((g) => g === 'empty').length

    function formatMs(ms: number) {
        const clamped = Math.max(0, ms)
        const s = Math.floor(clamped / 1000)
        const hh = String(Math.floor(s / 3600)).padStart(2, '0')
        const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
        const ss = String(s % 60).padStart(2, '0')
        return `${hh}:${mm}:${ss}`
    }

    const clearTimers = useCallback(() => {
        if (tickIntervalRef.current) {
            clearInterval(tickIntervalRef.current)
            tickIntervalRef.current = null
        }
        if (flipTimeoutRef.current) {
            clearTimeout(flipTimeoutRef.current)
            flipTimeoutRef.current = null
        }
    }, [])

    const scheduleCountdownAndFlip = useCallback(
        (endAtISO: string) => {
            clearTimers()
            const endAtMs = new Date(endAtISO).getTime()

            tickIntervalRef.current = window.setInterval(() => {
                const approxServerNow = Date.now() + serverOffsetRef.current
                const remaining = endAtMs - approxServerNow
                setTimer(formatMs(remaining))
                if (remaining <= 0 && flipNowRef.current) {
                    void flipNowRef.current()
                }
            }, 1000)

            const delayMs = Math.max(
                0,
                endAtMs - (Date.now() + serverOffsetRef.current)
            )
            flipTimeoutRef.current = window.setTimeout(() => {
                if (flipNowRef.current) {
                    void flipNowRef.current()
                }
            }, delayMs)
        },
        [clearTimers]
    )

    scheduleCountdownAndFlipRef.current = scheduleCountdownAndFlip

    const applyDaily = useCallback((row: CurrentDaily) => {
        setDailyImage(row)
        if (row.name) setCorrectAnswer(row.name.toUpperCase())
        const serverNowMs = new Date(row.server_now).getTime()
        serverOffsetRef.current = serverNowMs - Date.now()
        scheduleCountdownAndFlipRef.current?.(row.end_at)
        setIsLoading(false)
    }, [])

    const flipNow = useCallback(async () => {
        clearTimers()

        setCurrentGuess('')
        setLastIncorrectGuess('')
        setGuesses(['empty', 'empty', 'empty', 'empty', 'empty', 'empty'])
        setGuessNames([])
        setIsAnimating(false)
        setShowConfetti(false)
        setGameWon(false)
        setDisabledLetters(new Set())
        resetGuessTimer()

        const next = await getDailyImage()
        if (!next) return
        applyDaily(next)
    }, [applyDaily, clearTimers, setGuesses, setGameWon])

    flipNowRef.current = flipNow

    const loadCurrent = useCallback(async () => {
        setIsLoading(true)
        const row = await getDailyImage()
        if (!row) {
            setIsLoading(false)
            return
        }
        applyDaily(row)
    }, [applyDaily])

    loadCurrentRef.current = loadCurrent

    const loadUnlimitedRef = useRef(false)

    const loadUnlimited = useCallback(
        async (
            filterOverride?: 'boy-group' | 'girl-group' | 'both',
            genFilterOverride?: number[],
            difficultyOverride?: InfiniteDifficulty,
            imageModeOverride?: ImageMode
        ) => {
            if (loadUnlimitedRef.current) return
            loadUnlimitedRef.current = true
            const activeImageMode = imageModeOverride ?? imageMode

            const filterForApi =
                filterOverride !== undefined ? filterOverride : groupFilter
            const currentFilter = filterForApi === 'both' ? null : filterForApi
            const currentGenFilter =
                genFilterOverride !== undefined ? genFilterOverride : genFilter
            const activeDifficulty = difficultyOverride ?? difficulty
            const activeConfig = getDifficultyConfig(activeDifficulty)
            const pullImages = async (bind: boolean, blocking = false) => {
                const batch = await takeUnlimitedImages(
                    5,
                    currentFilter,
                    currentGenFilter,
                    activeDifficulty,
                    activeImageMode,
                    bind,
                )
                if (batch.images.length > 0) return batch.images
                if (blocking && batch.exhausted) {
                    poolExhaustedRef.current = true
                    setPoolExhausted(true)
                }
                return []
            }
            const currentStreak = unlimitedStats.stats.currentStreak
            const milestones = [1, 10, 25, 50, 75, 100]
            const lastMilestone =
                milestones.filter((m) => m <= currentStreak).pop() || 0
            lastStreakMilestoneRef.current = lastMilestone

            // The cached overview does not follow rounds played since it was
            // fetched; resuming from it can pick an idol the server has moved past.
            await refreshOverview().catch(() => undefined)
            await prepareVisualNextIdol(activeDifficulty, activeImageMode).catch(() => undefined)
            const savedGameState = unlimitedStats.loadGameState(
                activeDifficulty,
                activeImageMode
            )
            const savedDifficulty = savedGameState?.difficulty ?? 'normal'
            const savedMatchesDifficulty =
                !!savedGameState && savedDifficulty === activeDifficulty

            if (savedGameState && !savedMatchesDifficulty) {
                unlimitedStats.clearGameState(activeDifficulty, activeImageMode)
            }

            if (savedGameState && savedMatchesDifficulty) {
                const isValidSavedState =
                    savedGameState.encodedIdolName &&
                    savedGameState.groupCategory &&
                    savedGameState.base64Group

                if (!isValidSavedState) {
                    await unlimitedStats.clearGameState(activeDifficulty, activeImageMode)
                    const newImages = await pullImages(true, true)
                    setIsLoading(false)

                    if (newImages.length > 0) {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(1)
                        guessesLoadedRef.current = true
                        setGuessNames([])
                        setDailyImage(newImages[0])
                        setSkipsRemaining(activeConfig.skips)
                        setHintsRemaining(activeConfig.hints)
                        setHintUsedOnIdol(null)
                        setCorrectAnswer(visibleIdolName(newImages[0].name).toUpperCase())
                    }
                    loadUnlimitedRef.current = false
                    return
                }

                const decodedName = decodeIdolName(
                    savedGameState.encodedIdolName
                )
                const decodedAltName = savedGameState.encodedAltName
                    ? decodeIdolName(savedGameState.encodedAltName)
                    : undefined

                const savedImage: DailyRow = {
                    id: savedGameState.idolId && savedGameState.idolId > 0 ? savedGameState.idolId : 0,
                    name: decodedName,
                    alt_name: decodedAltName,
                    group_type: savedGameState.groupType,
                    img_bucket: savedGameState.imgBucket,
                    group_category: savedGameState.groupCategory,
                    base64_group: savedGameState.base64Group,
                    base64_idol: savedGameState.base64Idol,
                    group_name: savedGameState.groupName,
                    zoom_x: savedGameState.zoomX,
                    zoom_y: savedGameState.zoomY,
                }

                if (
                    !matchesVisualGroupFilter(
                        savedImage.group_category,
                        currentFilter
                    )
                ) {
                    await unlimitedStats.clearGameState(activeDifficulty, activeImageMode)
                    const newImages = await pullImages(true, true)
                    setIsLoading(false)

                    if (newImages.length > 0) {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(1)
                        guessesLoadedRef.current = true
                        setGuessNames([])
                        setDailyImage(newImages[0])
                        setSkipsRemaining(activeConfig.skips)
                        setHintsRemaining(activeConfig.hints)
                        setHintUsedOnIdol(null)
                        setCorrectAnswer(visibleIdolName(newImages[0].name).toUpperCase())
                    }
                    loadUnlimitedRef.current = false
                    return
                }

                const savedGuesses: Array<'correct' | 'incorrect' | 'empty'> =
                    Array.isArray(savedGameState.guesses) &&
                    savedGameState.guesses.length === activeConfig.maxGuesses
                        ? (savedGameState.guesses as Array<
                              'correct' | 'incorrect' | 'empty'
                          >)
                        : emptyGuesses(activeConfig.maxGuesses)

                const hasWon =
                    savedGameState.guesses?.includes('correct') || false
                const hasLost =
                    savedGameState.guesses?.filter((g) => g === 'incorrect')
                        .length === activeConfig.maxGuesses || false

                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                guessesRef.current = savedGuesses
                currentImageBucketRef.current = savedImage.img_bucket

                setGameWon(hasWon)
                setGameLost(hasLost)
                setGuesses(savedGuesses)
                setGuessNames(savedGameState.guessNames ?? [])

                Promise.resolve().then(() => {
                    setDailyImage(savedImage)
                    setCorrectAnswer(visibleIdolName(decodedName).toUpperCase())
                    setHintsRemaining(
                        restoredHints(savedGameState, activeConfig.hints)
                    )
                    setHintUsedOnIdol(savedGameState.hintUsedOnIdol || null)
                    setSkipsRemaining(
                        savedGameState.skipsRemaining ?? activeConfig.skips
                    )
                })

                setTimeout(() => {
                    justLoadedGuessesRef.current = false
                }, 500)

                setCurrentGuess('')
                setLastIncorrectGuess('')
                setIsAnimating(false)
                setShowConfetti(false)
                setShowWinModal(false)
                setIsLoading(false)

                if (
                    savedGameState.prefetchedImages &&
                    savedGameState.prefetchedImages.length > 0
                ) {
                    const allImagesValid =
                        savedGameState.prefetchedImages.every(
                            (img) =>
                                img.group_category && img.base64_group
                        )

                    if (allImagesValid) {
                        const filteredPrefetched =
                            savedGameState.prefetchedImages.filter((img) =>
                                matchesVisualGroupFilter(
                                    img.group_category,
                                    currentFilter
                                )
                            )

                        if (filteredPrefetched.length > 0) {
                            setPrefetchedImages(filteredPrefetched)
                            setCurrentImageIndex(
                                savedGameState.currentImageIndex || 0
                            )
                        } else {
                            pullImages(false).then((newImages) => {
                                setPrefetchedImages(newImages)
                                setCurrentImageIndex(0)
                            })
                        }
                    } else {
                        pullImages(false).then((newImages) => {
                            setPrefetchedImages(newImages)
                            setCurrentImageIndex(0)
                        })
                    }
                } else {
                    pullImages(false).then((newImages) => {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(0)
                    })
                }
            } else {
                setIsLoading(true)
                const newImages = await pullImages(true, true)
                setIsLoading(false)

                if (newImages.length > 0) {
                    setPrefetchedImages(newImages)
                    setCurrentImageIndex(1)
                    guessesLoadedRef.current = true
                    setGuessNames([])
                    setDailyImage(newImages[0])
                    setSkipsRemaining(activeConfig.skips)
                    setHintsRemaining(activeConfig.hints)
                    setHintUsedOnIdol(null)
                    setCorrectAnswer(visibleIdolName(newImages[0].name).toUpperCase())
                }
            }

            loadUnlimitedRef.current = false
        },
        [
            unlimitedStats,
            setGuesses,
            setGameWon,
            setGameLost,
            setCurrentGuess,
            setLastIncorrectGuess,
            setIsAnimating,
            setShowConfetti,
            setShowWinModal,
            groupFilter,
            genFilter,
            difficulty,
            imageMode,
        ]
    )

    loadUnlimitedRefFunc.current = loadUnlimited

    const handleGameModeChange = useCallback(
        (
            mode: 'daily' | 'unlimited',
            filter?: 'boy-group' | 'girl-group' | 'both',
            genFilterParam?: number[],
            difficultyParam?: InfiniteDifficulty,
            imageModeParam?: ImageMode
        ) => {
            if (imageModeParam) setImageMode(imageModeParam)
            const nextDifficulty = difficultyParam ?? difficulty
            const difficultyChanged =
                mode === 'unlimited' && nextDifficulty !== difficulty
            const shouldLoadAnyway =
                pathname === '/visual/infinite' && mode === 'unlimited' && !dailyImage
            if (mode === gameMode && !shouldLoadAnyway && !difficultyChanged)
                return
            if (isSwitchingModeRef.current) return
            isSwitchingModeRef.current = true

            if (
                gameMode === 'unlimited' &&
                dailyImage &&
                !gameWon &&
                !gameLost
            ) {
                unlimitedStats.saveGameState({
                    groupType: dailyImage.group_type || '',
                    imgBucket: dailyImage.img_bucket,
                    idolId: dailyImage.id,
                    groupCategory: dailyImage.group_category,
                    base64Group: dailyImage.base64_group,
                    base64Idol: dailyImage.base64_idol,
                    encodedIdolName: encodeIdolName(dailyImage.name || ''),
                    encodedAltName: dailyImage.alt_name
                        ? encodeIdolName(dailyImage.alt_name)
                        : undefined,
                    groupName: dailyImage.group_name,
                    zoomX: dailyImage.zoom_x,
                    zoomY: dailyImage.zoom_y,
                    difficulty,
                    hintsRemaining,
                    hintUsedOnIdol: hintUsedOnIdol || undefined,
                    skipsRemaining: skipsRemaining,
                    guesses: guesses,
                    savedAt: new Date().toISOString(),
                    prefetchedImages: prefetchedImages.map((img) => ({
                        id: img.id,
                        name: img.name,
                        alt_name: img.alt_name,
                        group_type: img.group_type || '',
                        img_bucket: img.img_bucket,
                        group_category: img.group_category,
                        base64_group: img.base64_group,
                        base64_idol: img.base64_idol,
                        group_name: img.group_name,
                        zoom_x: img.zoom_x,
                        zoom_y: img.zoom_y,
                    })),
                    currentImageIndex: currentImageIndex,
                })
            }

            void savePlayerSettings({ game_mode: mode })

            if (filter !== undefined) {
                setGroupFilter(filter)
                void savePlayerSettings({ group_filter: filter })
            }

            if (genFilterParam !== undefined) {
                setGenFilter(genFilterParam)
                void savePlayerSettings({ gen_filter: genFilterParam })
            }

            if (difficultyParam !== undefined) {
                setDifficulty(difficultyParam)
                saveDifficulty(difficultyParam)
            }

            if (mode === 'unlimited') {
                setFocusedVisualSlot({
                    difficulty: nextDifficulty,
                    imageMode: imageModeParam ?? imageMode,
                })
            }

            const nextConfig = getDifficultyConfig(nextDifficulty)

            setDailyImage(null)
            setIsLoading(true)

            setTimeout(() => {
                setGameMode(mode)
            }, 0)

            if (mode === 'daily') {
                setCurrentGuess('')
                setLastIncorrectGuess('')
                setGuessNames([])
                setGuesses([
                    'empty',
                    'empty',
                    'empty',
                    'empty',
                    'empty',
                    'empty',
                ])
                setIsAnimating(false)
                setShowConfetti(false)
                setGameWon(false)
                setGameLost(false)
                setShowWinModal(false)
                setShowGameOver(false)
                setDisabledLetters(new Set())
                if (loadCurrentRef.current) {
                    void loadCurrentRef.current()
                }
            } else {
                clearTimers()
                setPrefetchedImages([])
                setCurrentImageIndex(0)
                loadUnlimitedRef.current = false
                lastStreakMilestoneRef.current = 0
                setCurrentGuess('')
                setLastIncorrectGuess('')
                setGuessNames([])
                setGuesses(emptyGuesses(nextConfig.maxGuesses))
                setIsAnimating(false)
                setShowConfetti(false)
                setGameWon(false)
                setGameLost(false)
                setShowWinModal(false)
                setShowGameOver(false)
                setDisabledLetters(new Set())
                setHintsRemaining(nextConfig.hints)
                setSkipsRemaining(nextConfig.skips)
                setHintUsedOnIdol(null)
                if (loadUnlimitedRefFunc.current) {
                    return loadUnlimitedRefFunc.current(
                        filter,
                        genFilterParam,
                        nextDifficulty,
                        imageModeParam ?? imageMode
                    )
                }
            }
        },
        [
            gameMode,
            clearTimers,
            setGuesses,
            setGameWon,
            setGameLost,
            dailyImage,
            guesses,
            gameWon,
            gameLost,
            unlimitedStats,
            prefetchedImages,
            currentImageIndex,
            hintsRemaining,
            hintUsedOnIdol,
            skipsRemaining,
            pathname,
            difficulty,
            imageMode,
            setImageMode,
        ]
    )

    const loadNextUnlimited = useCallback(
        async (
            overrideSkipsRemaining?: number,
            overrideHintsRemaining?: number,
            overrideGroupFilter?: 'boy-group' | 'girl-group' | 'both',
            overrideGenFilter?: number[],
            overrideDifficulty?: InfiniteDifficulty,
            overrideImageMode?: ImageMode,
            bindRound = false,
        ): Promise<boolean> => {
            guessInFlightRef.current = false
            const activeImageMode = overrideImageMode ?? imageMode
            const effectiveFilter = overrideGroupFilter ?? groupFilter
            const effectiveGenFilter = overrideGenFilter ?? genFilter
            const activeDifficulty = overrideDifficulty ?? difficulty
            const activeConfig = getDifficultyConfig(activeDifficulty)
            const pullImages = (bind: boolean) =>
                takeUnlimitedImages(
                    5,
                    effectiveFilter === 'both' ? null : effectiveFilter,
                    effectiveGenFilter,
                    activeDifficulty,
                    activeImageMode,
                    bind,
                )
            const replaying =
                bindRound ||
                overrideGroupFilter !== undefined ||
                overrideGenFilter !== undefined ||
                overrideDifficulty !== undefined ||
                overrideImageMode !== undefined
            if (poolExhaustedRef.current && !replaying) return false
            let issuedImages = prefetchedImages
            let issuedIndex = currentImageIndex
            if (!bindRound && overrideGroupFilter === undefined) {
                const prepared = await prepareVisualNextIdol(
                    activeDifficulty,
                    activeImageMode,
                ).catch(() => null)
                if (prepared && prepared.queue.length > 0) {
                    issuedImages = prepared.queue
                    issuedIndex = prepared.nextIndex
                    setPrefetchedImages(prepared.queue)
                }
            }
            const needsFetch =
                bindRound ||
                issuedImages.length <= issuedIndex ||
                overrideGroupFilter !== undefined
            if (needsFetch) {
                if (advancingRef.current) return false
                advancingRef.current = true
            }
            if (replaying) {
                poolExhaustedRef.current = false
                setPoolExhausted(false)
            }
            if (!gameWon && !gameLost) {
                const hasGuesses = guesses.some(
                    (g) => g === 'incorrect' || g === 'correct'
                )
                if (hasGuesses) {
                    const currentStreak = unlimitedStats.stats.currentStreak
                    if (currentStreak >= 5 && !hasTrackedCurrentGame.current) {
                        void trackUnlimitedGame(currentStreak, activeDifficulty, imageMode)
                        hasTrackedCurrentGame.current = true
                    }
                    unlimitedStats.updateStats()
                }
                lastStreakMilestoneRef.current = 0
            }

            hasTrackedCurrentGame.current = false

            const freshGuesses = emptyGuesses(activeConfig.maxGuesses)
            const finalSkipsRemaining = overrideSkipsRemaining ?? skipsRemaining
            const finalHintsRemaining = overrideHintsRemaining ?? hintsRemaining

            const startRound = () => {
                setCurrentGuess('')
                setLastIncorrectGuess('')
                setGuessNames([])
                setGuesses(freshGuesses)
                setIsAnimating(false)
                setShowConfetti(false)
                setGameWon(false)
                setGameLost(false)
                setShowGameOver(false)
                setShowWinModal(false)
                resetGuessTimer()
                if (overrideSkipsRemaining !== undefined)
                    setSkipsRemaining(overrideSkipsRemaining)
                if (overrideHintsRemaining !== undefined)
                    setHintsRemaining(overrideHintsRemaining)
                setHintUsedOnIdol(null)
                setCorrectAnswer('')
                setIsLoading(false)
            }

            const buildGameState = (
                row: DailyRow,
                nextImageIndex: number,
                images: DailyRow[]
            ) => ({
                groupType: row.group_type || '',
                imgBucket: row.img_bucket,
                idolId: row.id,
                groupCategory: row.group_category,
                base64Group: row.base64_group,
                base64Idol: row.base64_idol,
                encodedIdolName: encodeIdolName(row.name || ''),
                encodedAltName: row.alt_name
                    ? encodeIdolName(row.alt_name)
                    : undefined,
                groupName: row.group_name,
                zoomX: row.zoom_x,
                zoomY: row.zoom_y,
                difficulty: activeDifficulty,
                hintsRemaining: finalHintsRemaining,
                skipsRemaining: finalSkipsRemaining,
                guesses: freshGuesses,
                savedAt: new Date().toISOString(),
                prefetchedImages: images.map((img) => ({
                    id: img.id,
                    name: img.name,
                    alt_name: img.alt_name,
                    group_type: img.group_type || '',
                    img_bucket: img.img_bucket,
                    group_category: img.group_category,
                    base64_group: img.base64_group,
                    base64_idol: img.base64_idol,
                    group_name: img.group_name,
                    zoom_x: img.zoom_x,
                    zoom_y: img.zoom_y,
                })),
                currentImageIndex: nextImageIndex,
            })

            const usePrefetch =
                !bindRound &&
                issuedImages.length > issuedIndex &&
                !overrideGroupFilter
            if (usePrefetch) {
                startRound()
                const row = issuedImages[issuedIndex]
                const nextImageIndex = issuedIndex + 1
                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                setDailyImage(row)
                setCorrectAnswer(visibleIdolName(row.name).toUpperCase())
                setCurrentImageIndex(nextImageIndex)
                setTimeout(() => {
                    justLoadedGuessesRef.current = false
                }, 300)

                void unlimitedStats
                    .saveGameState(
                        buildGameState(row, nextImageIndex, issuedImages),
                        activeDifficulty,
                        activeImageMode,
                    )
                    .then((ok) => {
                        if (!ok) void refreshOverview().catch(() => undefined)
                    })

                if (issuedImages.length > nextImageIndex) {
                    const nextRow = issuedImages[nextImageIndex]
                    if (
                        nextRow &&
                        nextRow.group_category &&
                        nextRow.base64_group
                    ) {
                        const img = new window.Image()
                        img.src = getImageUrl(
                            nextRow.group_type || '',
                            nextRow.img_bucket,
                            activeImageMode === 'zoom' ? 'clear' : 1,
                            'unlimited',
                            nextRow.group_category,
                            nextRow.base64_group
                        )
                    }
                }

                if (nextImageIndex >= issuedImages.length - 2) {
                    void pullImages(false).then((batch) => {
                        if (batch.exhausted || batch.images.length === 0) return
                        setPrefetchedImages((prev) => [...prev, ...batch.images])
                    })
                }
                return true
            }
            try {
                const batch = await pullImages(bindRound)
                advancingRef.current = false
                if (batch.images.length === 0) {
                    if (batch.exhausted) {
                        poolExhaustedRef.current = true
                        setPoolExhausted(true)
                    }
                    return false
                }
                poolExhaustedRef.current = false
                setPoolExhausted(false)
                startRound()
                const newImages = batch.images
                const basePrefetched =
                    bindRound || overrideGroupFilter ? [] : issuedImages
                const updatedPrefetched = [
                    ...basePrefetched,
                    ...newImages,
                ]
                setPrefetchedImages(updatedPrefetched)
                const row = newImages[0]
                const nextImageIndex = basePrefetched.length
                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                setDailyImage(row)
                setCorrectAnswer(visibleIdolName(row.name).toUpperCase())
                setCurrentImageIndex(nextImageIndex + 1)
                setTimeout(() => {
                    justLoadedGuessesRef.current = false
                }, 300)

                void unlimitedStats
                    .saveGameState(
                        buildGameState(
                            row,
                            nextImageIndex + 1,
                            updatedPrefetched,
                        ),
                        activeDifficulty,
                        activeImageMode,
                    )
                    .then((ok) => {
                        if (!ok) void refreshOverview().catch(() => undefined)
                    })
                return true
            } catch {
                advancingRef.current = false
                return false
            }
        },
        [
            imageMode,
            prefetchedImages,
            currentImageIndex,
            setGuesses,
            setGameWon,
            setGameLost,
            unlimitedStats,
            gameWon,
            gameLost,
            guesses,
            hintsRemaining,
            skipsRemaining,
            groupFilter,
            genFilter,
            difficulty,
        ]
    )

    const givingUpRef = useRef(false)
    const handleGiveUpVisual = useCallback(async () => {
        if (givingUpRef.current || gameMode !== 'unlimited' || gameLost) return false
        givingUpRef.current = true
        try {
            const ended = await giveUpVisualRound(difficulty, imageMode, dailyImage?.id)
            setCorrectAnswer(ended.answer)
            setLostStreak(ended.endedStreak)
            setGameLost(true)
            setShowGameOver(true)
            setIsLoading(false)
            return true
        } catch {
            showRoundNotice("COULDN'T END RUN")
            return false
        } finally {
            givingUpRef.current = false
        }
    }, [dailyImage?.id, difficulty, gameLost, gameMode, imageMode, setGameLost, showRoundNotice])

    const handlePlayAgain = useCallback(
        (
            overrideGroupFilter?: 'boy-group' | 'girl-group' | 'both',
            overrideGenFilter?: number[],
            overrideDifficulty?: InfiniteDifficulty,
            overrideImageMode?: ImageMode
        ) => {
            if (restartingRef.current) return Promise.resolve(false)
            if (overrideImageMode) setImageMode(overrideImageMode)
            advancingRef.current = false
            setShowGameOver(false)
            setRoundNotice(null)
            const nextDifficulty = overrideDifficulty ?? difficulty
            const nextConfig = getDifficultyConfig(nextDifficulty)
            const nextImageMode = overrideImageMode ?? imageMode
            const lostRestart = playAgainBindsNewRound({
                unlimited: gameMode === 'unlimited',
                gameLost,
                awaitingPlayAgain: runAwaitingPlayAgain('infinite', difficulty, imageMode),
            })
            const keptStreak = endedRunStreak('infinite', difficulty, imageMode)
            if (lostRestart) {
                clearRunEnded('infinite', difficulty, imageMode)
                if (nextDifficulty !== difficulty || nextImageMode !== imageMode) {
                    clearRunEnded('infinite', nextDifficulty, nextImageMode)
                }
            }
            if (nextDifficulty !== difficulty) {
                setDifficulty(nextDifficulty)
                saveDifficulty(nextDifficulty)
            }
            setFocusedVisualSlot({
                difficulty: nextDifficulty,
                imageMode: nextImageMode,
            })
            clearSeenIdols()

            if (overrideGroupFilter) {
                setGroupFilter(overrideGroupFilter)
                void savePlayerSettings({ group_filter: overrideGroupFilter })
            }

            if (overrideGenFilter) {
                setGenFilter(overrideGenFilter)
                void savePlayerSettings({ gen_filter: overrideGenFilter })
            }

            setHintsRemaining(nextConfig.hints)
            setSkipsRemaining(nextConfig.skips)
            setHintUsedOnIdol(null)
            setPrefetchedImages([])
            setCurrentImageIndex(0)
            if (lostRestart) {
                setIsLoading(true)
                setDailyImage(null)
            }

            restartingRef.current = true
            return (async () => {
                try {
                    if (lostRestart) {
                        await releaseRound('unlimited', difficulty, imageMode, 'lost')
                        if (nextDifficulty !== difficulty || nextImageMode !== imageMode) {
                            await releaseRound('unlimited', nextDifficulty, nextImageMode, 'lost')
                        }
                    } else {
                        await unlimitedStats.clearGameState(difficulty, imageMode)
                        if (nextDifficulty !== difficulty || nextImageMode !== imageMode) {
                            await unlimitedStats.clearGameState(nextDifficulty, nextImageMode)
                        }
                    }
                    const started = await loadNextUnlimited(
                        nextConfig.skips,
                        nextConfig.hints,
                        overrideGroupFilter,
                        overrideGenFilter,
                        nextDifficulty,
                        nextImageMode,
                        lostRestart,
                    )
                    if (!started) {
                        if (lostRestart) {
                            markRunEnded('infinite', nextDifficulty, nextImageMode, keptStreak)
                            setLostStreak(keptStreak)
                            setGameLost(true)
                            setShowGameOver(true)
                        }
                        setIsLoading(false)
                        showRoundNotice("COULDN'T START ROUND")
                        return false
                    }
                    setLostStreak(0)
                    return true
                } catch {
                    if (lostRestart) {
                        markRunEnded('infinite', nextDifficulty, nextImageMode, keptStreak)
                        setLostStreak(keptStreak)
                        setGameLost(true)
                        setShowGameOver(true)
                    }
                    setIsLoading(false)
                    showRoundNotice("COULDN'T START ROUND")
                    return false
                } finally {
                    restartingRef.current = false
                }
            })()
        },
        [
            loadNextUnlimited,
            unlimitedStats,
            difficulty,
            imageMode,
            setImageMode,
            gameMode,
            gameLost,
            setGameLost,
            showRoundNotice,
        ]
    )

    const recoverFailedUnlimitedGuess = useCallback(
        async (reason: RoundGuessFailure, guess: string): Promise<GuessVerdict | null> => {
            const attempt = () =>
                judgeRoundGuess({
                    pool: 'unlimited',
                    guess,
                    imgBucket: dailyImage?.img_bucket,
                    idolId: dailyImage?.id,
                    difficulty,
                    imageMode,
                })
            if (reason === 'submit_error') {
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            if (reason === 'finished') {
                await refreshOverview().catch(() => undefined)
                const round = readActiveRound('unlimited', difficulty, imageMode)
                if (round?.lastOutcome === 'lost' || runAwaitingPlayAgain('infinite', difficulty, imageMode)) {
                    setGameLost(true)
                    setShowGameOver(true)
                    setLostStreak(endedRunStreak('infinite', difficulty, imageMode))
                }
                showRoundNotice('ROUND ALREADY OVER')
                return null
            }
            const bindIssuedQueue = async () => {
                setIsLoading(true)
                const started = await loadNextUnlimited(
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    difficulty,
                    imageMode,
                    true,
                )
                if (!started) {
                    setIsLoading(false)
                    showRoundNotice("COULDN'T START ROUND")
                    return null
                }
                showRoundNotice('NEW ROUND READY')
                return null
            }
            if (reason === 'rejected' || reason === 'focus_error') {
                await refreshOverview().catch(() => undefined)
                if (issuedQueueNeedsBind(readActiveRound('unlimited', difficulty, imageMode))) {
                    return bindIssuedQueue()
                }
                const retry = await attempt()
                if (retry.ok) return retry.verdict
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            await refreshOverview().catch(() => undefined)
            const round = readActiveRound('unlimited', difficulty, imageMode)
            if (issuedQueueNeedsBind(round)) return bindIssuedQueue()
            if (!lostRoundNeedsFreshBind(round)) {
                const retry = await attempt()
                if (retry.ok) return retry.verdict
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            await releaseRound('unlimited', difficulty, imageMode, 'lost')
            clearRunEnded('infinite', difficulty, imageMode)
            setIsLoading(true)
            const started = await loadNextUnlimited(
                undefined,
                undefined,
                undefined,
                undefined,
                difficulty,
                imageMode,
                true,
            )
            if (!started) {
                setGameLost(true)
                setShowGameOver(true)
                setIsLoading(false)
                showRoundNotice("COULDN'T START ROUND")
                return null
            }
            showRoundNotice('NEW ROUND READY')
            return null
        },
        [dailyImage, difficulty, imageMode, loadNextUnlimited, setGameLost, showRoundNotice],
    )

    const skipInFlightRef = useRef(false)
    const handleSkip = useCallback(() => {
        if (!dailyImage || skipsRemaining <= 0 || skipInFlightRef.current) return
        skipInFlightRef.current = true
        void (async () => {
            try {
                const left = await consumeRoundSkip('unlimited', difficulty, imageMode)
                if (left == null) {
                    setSkipsRemaining(0)
                    return
                }
                setSkipsRemaining(left)
                if (posthogConfigured) {
                    posthog.capture('classic_game_round_skipped', {
                        game_mode: 'unlimited',
                        difficulty,
                        image_mode: imageMode,
                        skips_remaining: left,
                    })
                }
                loadNextUnlimited(left)
            } finally {
                skipInFlightRef.current = false
            }
        })()
    }, [dailyImage, skipsRemaining, loadNextUnlimited, difficulty, imageMode])

    const handleKeyPress = useCallback(
        (key: string, guessOverride?: string) => {
            if (suspendInputRef.current || poolExhaustedRef.current) return
            if (gameMode === 'daily' && todayCompleted) return
            if ((gameMode === 'unlimited' || pathname === '/visual/infinite') && !dailyImage) return

            if (key === 'ENTER') {
                const activeGuess = guessOverride ?? currentGuess
                if (
                    activeGuess.trim() &&
                    guesses.some((g) => g === 'empty') &&
                    !isAnimating &&
                    !gameWon &&
                    !gameLost
                ) {
                    const normalizedGuess = activeGuess.toUpperCase().trim()

                    if (!idolNamesSet.has(normalizedGuess)) {
                        setNotInList(true)
                        setIsAnimating(true)
                        setTimeout(() => {
                            setIsAnimating(false)
                            setTimeout(() => setNotInList(false), 1000)
                        }, 500)
                        return
                    }

                    if (guessInFlightRef.current) return
                    guessInFlightRef.current = true
                    const releaseGuess = () => {
                        guessInFlightRef.current = false
                    }
                    void (async () => {
                        try {
                    setRoundNotice(null)
                    let verdict: GuessVerdict | null
                    if (gameMode === 'unlimited') {
                        const judged = await judgeRoundGuess({
                            pool: 'unlimited',
                            guess: normalizedGuess,
                            imgBucket: dailyImage?.img_bucket,
                            idolId: dailyImage?.id,
                            difficulty,
                            imageMode,
                        })
                        verdict = judged.ok
                            ? judged.verdict
                            : await recoverFailedUnlimitedGuess(judged.reason, normalizedGuess)
                    } else {
                        verdict = await judgeDailyGuess(normalizedGuess, dailyImage?.id)
                    }
                    if (!verdict) {
                        releaseGuess()
                        return
                    }
                    const isCorrect = verdict.correct
                    const matchedAnswer = (verdict.answer || '').toUpperCase()
                    if (matchedAnswer) setCorrectAnswer(matchedAnswer)
                    setGuessNames((prev) => [...prev, normalizedGuess])
                    const guessLimit = gameMode === 'unlimited' ? maxGuesses : 6
                    const guessNumber = verdict.guessCount || guessLimit - remainingGuesses + 1

                    if (gameMode === 'daily') {
                        saveGuessAttempt()
                    }

                    setIsAnimating(true)

                    if (!isCorrect) {
                        setLastIncorrectGuess(normalizedGuess)
                        setCurrentGuess('')

                        // Track letters that are NOT in the correct answer (only for daily mode)
                        if (gameMode === 'daily') {
                            verdict.absentLetters.forEach((letter) => {
                                setDisabledLetters((prev) => {
                                    const next = new Set(prev)
                                    next.add(letter)
                                    return next
                                })
                            })
                        }

                        setTimeout(() => {
                            releaseGuess()
                            setIsAnimating(false)
                            setLastIncorrectGuess('')
                            const emptyIndex = guesses.findIndex(
                                (g) => g === 'empty'
                            )
                            if (emptyIndex === -1) return
                            const newGuesses = [...guesses]
                            newGuesses[emptyIndex] = 'incorrect'
                            setGuesses(newGuesses)
                            const remainingAfterThis = newGuesses.filter(
                                (g) => g === 'empty'
                            ).length
                            if (remainingAfterThis === 0) {
                                setTimeout(() => {
                                    setGameLost(true)
                                    if (posthogConfigured) {
                                        posthog.capture('classic_game_round_completed', {
                                            game_mode: gameMode,
                                            outcome: 'lost',
                                            guess_count: guessLimit,
                                            difficulty,
                                            image_mode: imageMode,
                                        })
                                    }
                                    if (gameMode === 'daily') {
                                        handleGameLoss()
                                        setTimeout(() => {
                                            setShowWinModal(true)
                                        }, 2000)
                                    } else {
                                        const currentStreak =
                                            endedRunStreak('infinite', difficulty, imageMode) ||
                                            unlimitedStats.stats.currentStreak
                                        setLostStreak(currentStreak)
                                        if (
                                            currentStreak >= 5 &&
                                            !hasTrackedCurrentGame.current
                                        ) {
                                            void trackUnlimitedGame(
                                                currentStreak,
                                                difficulty,
                                                imageMode
                                            )
                                            hasTrackedCurrentGame.current = true
                                        }
                                        unlimitedStats.updateStats()
                                        lastStreakMilestoneRef.current = 0
                                        clearSeenIdols()
                                    }
                                }, 300)
                            } else if (gameMode === 'daily') {
                                saveProgress()
                            }
                        }, 500)
                    } else {
                        const emptyIndex = guesses.findIndex(
                            (g) => g === 'empty'
                        )
                        setGameWon(true)
                        if (posthogConfigured) {
                            posthog.capture('classic_game_round_completed', {
                                game_mode: gameMode,
                                outcome: 'won',
                                guess_count: guessNumber,
                                difficulty,
                                image_mode: imageMode,
                            })
                        }
                        if (gameMode === 'unlimited')
                            setCorrectAnswer(matchedAnswer)
                        if (gameMode === 'daily') setShowConfetti(true)
                        setIsAnimating(false)
                        setCurrentGuess('')
                        setGuesses((prev) => {
                            const newGuesses = [...prev]
                            if (emptyIndex === -1) return prev
                            newGuesses[emptyIndex] = 'correct'
                            return newGuesses
                        })
                        if (gameMode === 'daily') {
                            handleGameWin(guessNumber)
                            releaseGuess()
                            setTimeout(() => setShowWinModal(true), 2000)
                        } else {
                            const currentStreak =
                                unlimitedStats.stats.currentStreak
                            const newStreak = currentStreak + 1
                            if (newStreak % 5 === 0) {
                                setStreakMilestone(newStreak)
                                setShowStreakPopup(true)
                            }
                            unlimitedStats.updateStats()
                        }
                    }
                        } catch {
                            releaseGuess()
                        }
                    })()
                }
            } else if (key === '✕') {
                if (!gameWon && !gameLost) {
                    setRoundNotice(null)
                    setCurrentGuess((prev) => prev.slice(0, -1))
                }
            } else {
                if (
                    guesses.some((g) => g === 'empty') &&
                    !isAnimating &&
                    !gameWon &&
                    !gameLost &&
                    currentGuess.length < 20
                ) {
                    setRoundNotice(null)
                    if (lastIncorrectGuess) setLastIncorrectGuess('')
                    setCurrentGuess((prev) => prev + key)
                }
            }
        },
        [
            imageMode,
            currentGuess,
            guesses,
            isAnimating,
            gameWon,
            gameLost,
            remainingGuesses,
            todayCompleted,
            handleGameWin,
            handleGameLoss,
            saveProgress,
            setGameLost,
            setGameWon,
            setGuesses,
            dailyImage,
            saveGuessAttempt,
            lastIncorrectGuess,
            gameMode,
            pathname,
            unlimitedStats,
            difficulty,
            maxGuesses,
            recoverFailedUnlimitedGuess,
        ]
    )

    useEffect(() => {
        const handlePhysicalKeyPress = (event: KeyboardEvent) => {
            if (suspendInputRef.current) return
            const target = event.target as HTMLElement
            if (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable
            ) {
                return
            }
            if (event.repeat) return
            const key = event.key.toUpperCase()
            if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z0-9]$/.test(key)) {
                event.preventDefault()
            }
            if (key === 'ENTER') {
                handleKeyPress('ENTER')
            } else if (key === 'BACKSPACE') {
                handleKeyPress('✕')
            } else if (/^[A-Z0-9]$/.test(key)) {
                if (!disabledLetters.has(key)) {
                    handleKeyPress(key)
                }
            }
        }
        window.addEventListener('keydown', handlePhysicalKeyPress)
        return () =>
            window.removeEventListener('keydown', handlePhysicalKeyPress)
    }, [handleKeyPress, disabledLetters])

    const hasLoadedInitialRef = useRef(false)

    useEffect(() => {
        const loadGenFilter = () => {
            const parsed = getProfile()?.gen_filter
            if (isValidInfiniteGenFilter(parsed)) {
                setGenFilter(parsed)
            } else {
                setGenFilter(DEFAULT_INFINITE_GEN_FILTER)
            }
        }

        const savedFilter = getProfile()?.group_filter
        if (
            savedFilter === 'boy-group' ||
            savedFilter === 'girl-group' ||
            savedFilter === 'both'
        ) {
            setGroupFilter(savedFilter)
        } else {
            setGroupFilter('both')
        }

        if (pathname === '/visual/infinite') {
            const applyVisualSlot = () => {
                // Play Again releases the lost round first, which still reads as lost.
                if (!playerReady() || restartingRef.current) return
                const focused = getFocusedVisualSlot()
                if (!focused && getUnfinishedVisualRuns().length > 0) return
                const slot = focused ?? getVisualResumeSlot()
                const savedFilters = getSavedVisualFilters(slot.difficulty, slot.imageMode)
                setGroupFilter(savedFilters.group)
                if (savedFilters.gens) setGenFilter(savedFilters.gens)
                else loadGenFilter()
                const slotUnfinished = getUnfinishedVisualRuns().some(
                    (run) =>
                        run.difficulty === slot.difficulty &&
                        run.imageMode === slot.imageMode
                )
                if (
                    !visualGameOverSuppressed() &&
                    !slotUnfinished &&
                    runAwaitingPlayAgain('infinite', slot.difficulty, slot.imageMode)
                ) {
                    setGameMode('unlimited')
                    setDifficulty(slot.difficulty)
                    setImageMode(slot.imageMode)
                    setLostStreak(endedRunStreak('infinite', slot.difficulty, slot.imageMode))
                    setGameLost(true)
                    setShowGameOver(true)
                    setIsLoading(false)
                }
            }
            applyVisualSlot()
            return subscribePlayer(applyVisualSlot)
        }

        if (getProfile()?.game_mode === 'unlimited') {
            setGameMode('unlimited')
        } else {
            hasLoadedInitialRef.current = true
        }
        loadGenFilter()
    }, [pathname, setGameLost, setImageMode])

    useEffect(() => {
        if (pathname !== '/visual/infinite') return
        const sync = () => {
            if (!playerReady()) return
            const focused = getFocusedVisualSlot()
            const savedFilters = focused
                ? getSavedVisualFilters(focused.difficulty, focused.imageMode)
                : getSavedVisualFilters()
            setGroupFilter(savedFilters.group)
            if (savedFilters.gens) setGenFilter(savedFilters.gens)
        }
        return subscribePlayer(sync)
    }, [pathname])

    useEffect(() => {
        // Don't auto-load on infinite page - let the page handle it via handleGameModeChange
        if (pathname === '/visual/infinite') return

        if (!hasLoadedInitialRef.current && gameMode === 'daily') return
        hasLoadedInitialRef.current = true
        let mounted = true
        const loadGame = async () => {
            if (!mounted) return
            if (gameMode === 'daily' && initialDaily && !seededDailyRef.current) {
                seededDailyRef.current = true
                applyDaily(initialDaily)
                return
            }
            setDailyImage(null)
            setIsLoading(true)
            if (gameMode === 'daily') {
                if (loadCurrentRef.current) {
                    await loadCurrentRef.current()
                }
            } else {
                if (loadUnlimitedRefFunc.current) {
                    await loadUnlimitedRefFunc.current()
                }
            }
            if (isSwitchingModeRef.current) {
                setTimeout(() => {
                    isSwitchingModeRef.current = false
                }, 100)
            }
        }
        void loadGame()

        resetGuessTimer()
        return () => {
            mounted = false
            clearTimers()
        }
    }, [gameMode, pathname, clearTimers, initialDaily, applyDaily])

    useEffect(() => {
        const update = () =>
            setWindowDimensions({
                width: window.innerWidth,
                height: window.innerHeight,
            })
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])

    useEffect(() => {
        const check = () => {
            if (!playerReady()) return
            try {
                const seen = getProfile()?.seen_notices?.welcome
                if (!seen) {
                    setShowHelp(true)
                    void savePlayerSettings({ seen_notices: { welcome: true } })
                }
            } catch (error) {
                console.error('Error checking first visit:', error)
            }
        }
        check()
        return subscribePlayer(check)
    }, [])

    useEffect(() => {
        const handleEmergencyRecovery = () => {
            if (gameMode === 'unlimited') {
                const savedGameState = unlimitedStats.loadGameState()
                const isValidSavedState =
                    savedGameState &&
                    savedGameState.encodedIdolName &&
                    savedGameState.groupCategory &&
                    savedGameState.base64Group
                if (isValidSavedState) {
                    const decodedName = decodeIdolName(
                        savedGameState.encodedIdolName
                    )
                    const decodedAltName = savedGameState.encodedAltName
                        ? decodeIdolName(savedGameState.encodedAltName)
                        : undefined
                    const savedImage: DailyRow = {
                        id: savedGameState.idolId && savedGameState.idolId > 0 ? savedGameState.idolId : 0,
                        name: decodedName,
                        alt_name: decodedAltName,
                        group_type: savedGameState.groupType,
                        img_bucket: savedGameState.imgBucket,
                        group_category: savedGameState.groupCategory,
                        base64_group: savedGameState.base64Group,
                        base64_idol: savedGameState.base64Idol,
                        group_name: savedGameState.groupName,
                        zoom_x: savedGameState.zoomX,
                        zoom_y: savedGameState.zoomY,
                    }
                    if (
                        !matchesVisualGroupFilter(
                            savedImage.group_category,
                            groupFilter
                        )
                    ) {
                        unlimitedStats.clearGameState(difficulty)
                        setDailyImage(null)
                        setIsLoading(true)
                        guessesLoadedRef.current = false
                        justLoadedGuessesRef.current = false
                        setGuesses(emptyGuesses(maxGuesses))
                        setGuessNames([])
                        setGameWon(false)
                        setGameLost(false)
                        setCurrentGuess('')
                        setLastIncorrectGuess('')
                        if (loadUnlimitedRefFunc.current) {
                            void loadUnlimitedRefFunc.current()
                        }
                        return
                    }
                    const savedGuesses: Array<
                        'correct' | 'incorrect' | 'empty'
                    > =
                        Array.isArray(savedGameState.guesses) &&
                        savedGameState.guesses.length === maxGuesses
                            ? (savedGameState.guesses as Array<
                                  'correct' | 'incorrect' | 'empty'
                              >)
                            : emptyGuesses(maxGuesses)

                    const hasWon =
                        savedGameState.guesses?.includes('correct') || false
                    const hasLost =
                        savedGameState.guesses?.filter((g) => g === 'incorrect')
                            .length === maxGuesses || false

                    guessesLoadedRef.current = true
                    justLoadedGuessesRef.current = true
                    guessesRef.current = savedGuesses
                    currentImageBucketRef.current = savedImage.img_bucket

                    setGameWon(hasWon)
                    setGameLost(hasLost)
                    setGuesses(savedGuesses)
                    setGuessNames(savedGameState.guessNames ?? [])

                    Promise.resolve().then(() => {
                        setDailyImage(savedImage)
                        setCorrectAnswer(visibleIdolName(decodedName).toUpperCase())
                    })

                    setTimeout(() => {
                        justLoadedGuessesRef.current = false
                    }, 500)
                    setIsLoading(false)
                } else {
                    console.error(
                        '[Emergency Recovery] Invalid or missing saved state, clearing and re-triggering unlimited flow'
                    )
                    unlimitedStats.clearGameState(difficulty)
                    setDailyImage(null)
                    setIsLoading(true)
                    guessesLoadedRef.current = false
                    justLoadedGuessesRef.current = false
                    setGuesses(emptyGuesses(maxGuesses))
                    setGuessNames([])
                    setGameWon(false)
                    setGameLost(false)
                    setCurrentGuess('')
                    setLastIncorrectGuess('')
                    if (loadUnlimitedRefFunc.current) {
                        void loadUnlimitedRefFunc.current()
                    }
                }
            }
        }
        window.addEventListener(
            'idol-guessr-emergency-recovery',
            handleEmergencyRecovery
        )
        return () =>
            window.removeEventListener(
                'idol-guessr-emergency-recovery',
                handleEmergencyRecovery
            )
    }, [
        gameMode,
        unlimitedStats,
        setGuesses,
        setIsLoading,
        setGameWon,
        setGameLost,
        groupFilter,
        difficulty,
        maxGuesses,
    ])

    useEffect(() => {
        if (gameMode === 'unlimited' && (gameWon || gameLost)) {
            if (gameLost) {
                const timer = setTimeout(() => {
                    setShowGameOver(true)
                }, 2000)
                return () => clearTimeout(timer)
            } else {
                const delay = showStreakPopup ? 2400 : 2000
                const timer = setTimeout(() => {
                    loadNextUnlimited()
                }, delay)
                return () => clearTimeout(timer)
            }
        }
    }, [gameMode, gameWon, gameLost, loadNextUnlimited, showStreakPopup])

    const guessesLoadedRef = useRef(false)
    const justLoadedGuessesRef = useRef(false)
    const currentImageBucketRef = useRef<string | null>(null)
    const issuedFocusBucketRef = useRef<string | null>(null)

    useEffect(() => {
        if (!dailyImage) {
            guessesLoadedRef.current = false
            justLoadedGuessesRef.current = false
            currentImageBucketRef.current = null
        } else {
            currentImageBucketRef.current = dailyImage.img_bucket
        }
    }, [dailyImage])

    const guessesRef = useRef(guesses)
    useEffect(() => {
        guessesRef.current = guesses
    }, [guesses])

    useEffect(() => {
        if (!dailyImage || gameWon || gameLost || gameMode !== 'unlimited') {
            issuedFocusBucketRef.current = null
        }
        if (
            gameMode === 'unlimited' &&
            dailyImage &&
            !gameWon &&
            !gameLost &&
            guesses.length === maxGuesses &&
            guessesLoadedRef.current &&
            currentImageBucketRef.current === dailyImage.img_bucket &&
            !justLoadedGuessesRef.current
        ) {
            const allEmpty = guesses.every((g) => g === 'empty')
            const lostRound =
                guesses.length > 0 && guesses.every((g) => g === 'incorrect')
            if (
                allEmpty ||
                lostRound ||
                runAwaitingPlayAgain('infinite', difficulty, imageMode) ||
                issuedFocusBucketRef.current === dailyImage.img_bucket
            ) {
                return
            }
            issuedFocusBucketRef.current = dailyImage.img_bucket
            const issuedKey = dailyImage.id > 0 ? String(dailyImage.id) : dailyImage.img_bucket
            void focusIssuedIdol('unlimited', issuedKey, difficulty, imageMode).then((status) => {
                if (status !== 'focused') void refreshOverview().catch(() => undefined)
            })
        }
    }, [
        gameMode,
        dailyImage,
        gameWon,
        gameLost,
        guesses,
        difficulty,
        maxGuesses,
        imageMode,
    ])

    return {
        // core
        gameMode,
        handleGameModeChange,
        timer,
        isLoading,
        dailyImage,
        remainingGuesses,
        gameWon,
        gameLost,
        guesses,
        guessNames,
        // input/output state
        currentGuess,
        correctAnswer,
        lastIncorrectGuess,
        isAnimating,
        handleKeyPress,
        disabledLetters,
        notInList,
        roundNotice,
        // ui
        showConfetti,
        windowDimensions,
        showStats,
        setShowStats,
        showHelp,
        setShowHelp,
        showFeedback,
        setShowFeedback,
        showWinModal,
        setShowWinModal,
        // stats
        stats,
        statsLoaded,
        todayCompleted,
        todayCompletionData,
        loadGuessAttempts,
        // unlimited specific
        skipsRemaining,
        hintsRemaining,
        hintUsed: hintsRemaining < hintCount,
        maxGuesses,
        maxHints: hintCount,
        maxSkips: skipCount,
        difficulty,
        imageMode,
        setImageMode,
        setHintUsed: (used: boolean) => {
            if (used) setHintsRemaining(0)
        },
        hintUsedOnIdol,
        setHintUsedOnIdol,
        consumeHint: () => {
            const bucket = dailyImage?.img_bucket
            void (async () => {
                const result = await consumeRoundHint('unlimited', difficulty, imageMode)
                if (!result) return
                setHintsRemaining(result.hintsRemaining)
                if (bucket) setHintUsedOnIdol(bucket)
                if (result.groupName) {
                    setDailyImage((current) =>
                        current && current.img_bucket === bucket
                            ? { ...current, group_name: result.groupName ?? undefined }
                            : current
                    )
                }
            })()
        },
        showStreakPopup,
        streakMilestone,
        setShowStreakPopup,
        setStreakMilestone,
        showGameOver,
        lostStreak,
        handlePlayAgain,
        handleGiveUpVisual,
        handleSkip,
        loadNextUnlimited,
        poolExhausted,
        unlimitedCurrentStreak: unlimitedStats.stats.currentStreak,
        unlimitedMaxStreak: unlimitedStats.stats.maxStreak,
        unlimitedStatsData: unlimitedStats.stats,
        unlimitedStatsLoaded: unlimitedStats.isLoaded,
        groupFilter,
        genFilter,
    }
}
