'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import posthog from 'posthog-js'
import { revealHangulGroup } from '@/lib/game/actions'
import { clearRunEnded, consumeRoundSkip, endedRunStreak, flushPlayerSettingsNow, focusIssuedIdol, getHangulGame, getHangulSavedFilter, judgeRoundGuess, markRunEnded, playerReady, readActiveRound, refreshOverview, releaseRound, runAwaitingPlayAgain, savePlayerSettings, subscribePlayer, takeHangulImages, type GuessVerdict, type RoundGuessFailure } from '@/lib/player'
import { lostRoundNeedsFreshBind } from '@/lib/roundRestart'
import {
    type HangulImage,
    getHangulImageUrl,
    resetGuessTimer,
    addSeenHangulIdol,
    clearSeenHangulIdols,
    trackHangulGame,
} from '@/lib/supabase'
import { useHangulStats } from '@/components/stats/UserStats'
import { encodeIdolName, decodeIdolName } from '@/utils/encoding'

type GroupFilter = 'boy-group' | 'girl-group' | 'both'

const posthogConfigured = Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
        process.env.NEXT_PUBLIC_POSTHOG_HOST
)

export function useHangulGameController() {
    const [currentGuess, setCurrentGuess] = useState('')
    const [lastIncorrectGuess, setLastIncorrectGuess] = useState('')
    const [hangulImage, setHangulImage] = useState<HangulImage | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isAnimating, setIsAnimating] = useState(false)
    const [correctAnswer, setCorrectAnswer] = useState('')
    const [hangulName, setHangulName] = useState('')
    const [imageRevealed, setImageRevealed] = useState(false)
    const [showConfetti, setShowConfetti] = useState(false)
    const [showStats, setShowStats] = useState(false)
    const [showHelp, setShowHelp] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)
    const [showWinModal, setShowWinModal] = useState(false)
    const [windowDimensions, setWindowDimensions] = useState({
        width: 0,
        height: 0,
    })
    const [prefetchedImages, setPrefetchedImages] = useState<HangulImage[]>([])
    const [currentImageIndex, setCurrentImageIndex] = useState(0)
    const [showStreakPopup, setShowStreakPopup] = useState(false)
    const [streakMilestone, setStreakMilestone] = useState(0)
    const lastStreakMilestoneRef = useRef(0)
    const [showGameOver, setShowGameOver] = useState(false)
    const [skipsRemaining, setSkipsRemaining] = useState(3)
    const [guesses, setGuesses] = useState<Array<'correct' | 'incorrect' | 'empty'>>([
        'empty', 'empty', 'empty'
    ])
    const [gameWon, setGameWon] = useState(false)
    const [gameLost, setGameLost] = useState(false)
    const [groupFilter, setGroupFilter] = useState<GroupFilter>('both')
    const [finalStreak, setFinalStreak] = useState(0)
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

    const hangulStats = useHangulStats()

    const remainingGuesses = guesses.filter((g) => g === 'empty').length

    const guessesLoadedRef = useRef(false)
    const justLoadedGuessesRef = useRef(false)
    const currentImageBucketRef = useRef<string | null>(null)
    const issuedFocusBucketRef = useRef<string | null>(null)
    const guessesRef = useRef(guesses)
    const loadHangulRef = useRef(false)
    const loadHangulRefFunc = useRef<((filterOverride?: GroupFilter) => Promise<void>) | null>(null)
    const lossRecordedRef = useRef(false)
    const hasTrackedCurrentGame = useRef(false)
    const hangulGuessLock = useRef(false)

    useEffect(() => {
        guessesRef.current = guesses
    }, [guesses])

    useEffect(() => {
        if (!hangulImage) {
            guessesLoadedRef.current = false
            justLoadedGuessesRef.current = false
            currentImageBucketRef.current = null
        } else {
            currentImageBucketRef.current = hangulImage.img_bucket
        }
    }, [hangulImage])

    const loadHangul = useCallback(
        async (filterOverride?: GroupFilter) => {
            if (loadHangulRef.current) return
            loadHangulRef.current = true

            const filterForApi = filterOverride !== undefined ? filterOverride : groupFilter
            const currentFilter = filterForApi === 'both' ? null : filterForApi
            const pullImages = (bind: boolean) => takeHangulImages(5, currentFilter, bind)
            const currentStreak = hangulStats.stats.currentStreak
            const milestones = [1, 10, 25, 50, 75, 100]
            const lastMilestone = milestones.filter((m) => m <= currentStreak).pop() || 0
            lastStreakMilestoneRef.current = lastMilestone

            await refreshOverview().catch(() => undefined)
            const savedGameState = hangulStats.loadGameState()

            if (savedGameState) {
                // Only require encodedIdolName and hangulName - image data is optional
                const isValidSavedState =
                    savedGameState.encodedIdolName &&
                    savedGameState.hangulName

                if (!isValidSavedState) {
                    await hangulStats.clearGameState()
                    const newImages = await pullImages(true)
                    setIsLoading(false)

                    if (newImages.length > 0) {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(1)
                        guessesLoadedRef.current = true
                        setHangulImage(newImages[0])
                        setHangulName(newImages[0].hangul_name)
                        setSkipsRemaining(3)
                        setImageRevealed(false)
                        if (newImages[0].name) setCorrectAnswer(newImages[0].name.toUpperCase())
                        if (newImages[0].img_bucket) addSeenHangulIdol(newImages[0].img_bucket)
                    }
                    loadHangulRef.current = false
                    return
                }

                const decodedName = decodeIdolName(savedGameState.encodedIdolName)
                const decodedAltName = savedGameState.encodedAltName
                    ? decodeIdolName(savedGameState.encodedAltName)
                    : undefined

                const savedImage: HangulImage = {
                    id: savedGameState.idolId && savedGameState.idolId > 0 ? savedGameState.idolId : 0,
                    name: decodedName,
                    alt_name: decodedAltName,
                    hangul_name: savedGameState.hangulName,
                    group_type: savedGameState.groupType,
                    img_bucket: savedGameState.imgBucket,
                    group_category: savedGameState.groupCategory,
                    base64_group: savedGameState.base64Group,
                    base64_idol: savedGameState.base64Idol,
                    group_name: savedGameState.groupName,
                }

                if (currentFilter !== null && savedImage.group_category !== currentFilter) {
                    await hangulStats.clearGameState()
                    const newImages = await pullImages(true)
                    setIsLoading(false)

                    if (newImages.length > 0) {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(1)
                        guessesLoadedRef.current = true
                        setHangulImage(newImages[0])
                        setHangulName(newImages[0].hangul_name)
                        setSkipsRemaining(3)
                        setImageRevealed(false)
                        if (newImages[0].name) setCorrectAnswer(newImages[0].name.toUpperCase())
                        if (newImages[0].img_bucket) addSeenHangulIdol(newImages[0].img_bucket)
                    }
                    loadHangulRef.current = false
                    return
                }

                const savedGuesses: Array<'correct' | 'incorrect' | 'empty'> =
                    Array.isArray(savedGameState.guesses) && savedGameState.guesses.length === 3
                        ? (savedGameState.guesses as Array<'correct' | 'incorrect' | 'empty'>)
                        : ['empty', 'empty', 'empty']

                const hasWon = savedGameState.guesses?.includes('correct') || false
                const hasLost = savedGameState.guesses?.filter((g) => g === 'incorrect').length === 3 || false

                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                guessesRef.current = savedGuesses
                currentImageBucketRef.current = savedImage.img_bucket

                setGameWon(hasWon)
                setGameLost(hasLost)
                setGuesses(savedGuesses)

                Promise.resolve().then(() => {
                    setHangulImage(savedImage)
                    setHangulName(savedGameState.hangulName)
                    setCorrectAnswer(decodedName.toUpperCase())
                    setImageRevealed(Boolean(savedGameState.imageRevealed || savedGameState.groupName))
                    setSkipsRemaining(savedGameState.skipsRemaining ?? 3)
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

                if (savedGameState.prefetchedImages && savedGameState.prefetchedImages.length > 0) {
                    const allImagesValid = savedGameState.prefetchedImages.every(
                        (img) => img.hangul_name
                    )

                    if (allImagesValid) {
                        const filteredPrefetched =
                            currentFilter !== null
                                ? savedGameState.prefetchedImages.filter(
                                      (img) => img.group_category === currentFilter
                                  )
                                : savedGameState.prefetchedImages

                        if (filteredPrefetched.length > 0) {
                            setPrefetchedImages(filteredPrefetched as HangulImage[])
                            setCurrentImageIndex(savedGameState.currentImageIndex || 0)
                        } else {
                            pullImages(false).then((newImages) => {
                                setPrefetchedImages(newImages)
                                setCurrentImageIndex(0)
                                newImages.forEach((img) => {
                                    if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                                })
                            })
                        }
                    } else {
                        pullImages(false).then((newImages) => {
                            setPrefetchedImages(newImages)
                            setCurrentImageIndex(0)
                            newImages.forEach((img) => {
                                if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                            })
                        })
                    }
                } else {
                    pullImages(false).then((newImages) => {
                        setPrefetchedImages(newImages)
                        setCurrentImageIndex(0)
                        newImages.forEach((img) => {
                            if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                        })
                    })
                }
            } else {
                setIsLoading(true)
                const newImages = await pullImages(true)
                setIsLoading(false)

                if (newImages.length > 0) {
                    setPrefetchedImages(newImages)
                    setCurrentImageIndex(1)
                    guessesLoadedRef.current = true
                    setHangulImage(newImages[0])
                    setHangulName(newImages[0].hangul_name)
                    setSkipsRemaining(3)
                    setImageRevealed(false)
                    if (newImages[0].name) setCorrectAnswer(newImages[0].name.toUpperCase())
                    newImages.forEach((img) => {
                        if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                    })
                }
            }

            loadHangulRef.current = false
        },
        [hangulStats, groupFilter]
    )

    loadHangulRefFunc.current = loadHangul

    const loadNextHangul = useCallback(
        async (
            overrideSkipsRemaining?: number,
            overrideImageRevealed?: boolean,
            overrideGroupFilter?: GroupFilter,
            bindRound = false,
        ): Promise<boolean> => {
            const effectiveFilter = overrideGroupFilter ?? groupFilter
            const pullImages = (bind: boolean) =>
                takeHangulImages(5, effectiveFilter === 'both' ? null : effectiveFilter, bind)
            if (!gameWon && !gameLost) {
                const hasGuesses = guesses.some((g) => g === 'incorrect' || g === 'correct')
                if (hasGuesses) {
                    hangulStats.updateStats()
                }
                lastStreakMilestoneRef.current = 0
            }

            setCurrentGuess('')
            setLastIncorrectGuess('')
            const freshGuesses: Array<'correct' | 'incorrect' | 'empty'> = [
                'empty', 'empty', 'empty'
            ]
            setGuesses(freshGuesses)
            setIsAnimating(false)
            setShowConfetti(false)
            setGameWon(false)
            setGameLost(false)
            setShowGameOver(false)
            setShowWinModal(false)
            resetGuessTimer()
            lossRecordedRef.current = false
            hasTrackedCurrentGame.current = false

            const finalSkipsRemaining = overrideSkipsRemaining ?? skipsRemaining
            const finalImageRevealed = overrideImageRevealed ?? false

            if (overrideSkipsRemaining !== undefined) setSkipsRemaining(overrideSkipsRemaining)
            setImageRevealed(finalImageRevealed)

            const buildGameState = (
                row: HangulImage,
                nextImageIndex: number,
                images: HangulImage[]
            ) => ({
                groupType: row.group_type || '',
                imgBucket: row.img_bucket,
                groupCategory: row.group_category,
                base64Group: row.base64_group,
                base64Idol: row.base64_idol,
                encodedIdolName: encodeIdolName(row.name || ''),
                encodedAltName: row.alt_name ? encodeIdolName(row.alt_name) : undefined,
                hangulName: row.hangul_name,
                idolId: row.id,
                groupName: row.group_name,
                imageRevealed: finalImageRevealed,
                skipsRemaining: finalSkipsRemaining,
                guesses: freshGuesses,
                savedAt: new Date().toISOString(),
                prefetchedImages: images.map((img) => ({
                    id: img.id,
                    name: img.name,
                    alt_name: img.alt_name,
                    hangul_name: img.hangul_name,
                    group_type: img.group_type || '',
                    img_bucket: img.img_bucket,
                    group_category: img.group_category,
                    base64_group: img.base64_group,
                    base64_idol: img.base64_idol,
                    group_name: img.group_name,
                })),
                currentImageIndex: nextImageIndex,
            })

            const usePrefetch =
                !bindRound &&
                prefetchedImages.length > currentImageIndex &&
                !overrideGroupFilter
            if (usePrefetch) {
                const row = prefetchedImages[currentImageIndex]
                const nextImageIndex = currentImageIndex + 1
                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                setHangulImage(row)
                setHangulName(row.hangul_name)
                if (row.name) setCorrectAnswer(row.name.toUpperCase())
                setCurrentImageIndex(nextImageIndex)
                setTimeout(() => {
                    justLoadedGuessesRef.current = false
                }, 300)

                void hangulStats
                    .saveGameState(buildGameState(row, nextImageIndex, prefetchedImages))
                    .then((ok) => {
                        if (!ok) void refreshOverview().catch(() => undefined)
                    })

                if (prefetchedImages.length > nextImageIndex) {
                    const nextRow = prefetchedImages[nextImageIndex]
                    if (nextRow && nextRow.group_category && nextRow.base64_group) {
                        const imagesToPreload = ['hint', 'clear'].map((type) =>
                            getHangulImageUrl(
                                nextRow.group_category || '',
                                nextRow.base64_group || '',
                                nextRow.img_bucket,
                                type as 'hint' | 'clear'
                            )
                        )
                        imagesToPreload.forEach((url) => {
                            const img = new window.Image()
                            img.src = url
                        })
                    }
                }

                if (nextImageIndex >= prefetchedImages.length - 2) {
                    pullImages(false).then((newImages) => {
                        setPrefetchedImages((prev) => [...prev, ...newImages])
                        newImages.forEach((img) => {
                            if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                        })
                    })
                }
                setIsLoading(false)
                return true
            }
            try {
                const newImages = await pullImages(bindRound)
                if (newImages.length === 0) {
                    setIsLoading(false)
                    return false
                }
                const basePrefetched = bindRound || overrideGroupFilter ? [] : prefetchedImages
                const updatedPrefetched = [...basePrefetched, ...newImages]
                setPrefetchedImages(updatedPrefetched)
                const row = newImages[0]
                const nextImageIndex = basePrefetched.length
                guessesLoadedRef.current = true
                justLoadedGuessesRef.current = true
                setHangulImage(row)
                setHangulName(row.hangul_name)
                if (row.name) setCorrectAnswer(row.name.toUpperCase())
                setCurrentImageIndex(nextImageIndex + 1)
                setIsLoading(false)
                setTimeout(() => {
                    justLoadedGuessesRef.current = false
                }, 300)

                void hangulStats
                    .saveGameState(
                        buildGameState(row, nextImageIndex + 1, updatedPrefetched),
                    )
                    .then((ok) => {
                        if (!ok) void refreshOverview().catch(() => undefined)
                    })

                newImages.forEach((img) => {
                    if (img.img_bucket) addSeenHangulIdol(img.img_bucket)
                })
                return true
            } catch {
                setIsLoading(false)
                return false
            }
        },
        [
            prefetchedImages,
            currentImageIndex,
            hangulStats,
            gameWon,
            gameLost,
            guesses,
            skipsRemaining,
            groupFilter,
        ]
    )

    const handlePlayAgain = useCallback(
        (overrideGroupFilter?: GroupFilter) => {
            if (restartingRef.current) return
            const lostRestart = gameLost || runAwaitingPlayAgain('hangul')
            const keptStreak = endedRunStreak('hangul')
            setShowGameOver(false)
            setRoundNotice(null)
            if (lostRestart) clearRunEnded('hangul')
            lossRecordedRef.current = false
            hasTrackedCurrentGame.current = false
            clearSeenHangulIdols()

            if (overrideGroupFilter) {
                setGroupFilter(overrideGroupFilter)
                void savePlayerSettings({ hangul_group_filter: overrideGroupFilter })
            }

            setPrefetchedImages([])
            setCurrentImageIndex(0)
            if (lostRestart) {
                setIsLoading(true)
                setHangulImage(null)
            }
            restartingRef.current = true
            void (async () => {
                try {
                    if (lostRestart) {
                        await releaseRound('hangul', '', '', 'lost')
                    } else {
                        await hangulStats.clearGameState()
                    }
                    const started = await loadNextHangul(3, false, overrideGroupFilter, lostRestart)
                    if (!started) {
                        if (lostRestart) {
                            markRunEnded('hangul', '', '', keptStreak)
                            setFinalStreak(keptStreak)
                            setGameLost(true)
                            setShowGameOver(true)
                        }
                        setIsLoading(false)
                        showRoundNotice("COULDN'T START ROUND")
                    }
                } catch {
                    if (lostRestart) {
                        markRunEnded('hangul', '', '', keptStreak)
                        setFinalStreak(keptStreak)
                        setGameLost(true)
                        setShowGameOver(true)
                    }
                    setIsLoading(false)
                    showRoundNotice("COULDN'T START ROUND")
                } finally {
                    restartingRef.current = false
                }
            })()
        },
        [loadNextHangul, hangulStats, gameLost, showRoundNotice]
    )

    const skipInFlightRef = useRef(false)
    const handleSkip = useCallback(() => {
        if (!hangulImage || skipsRemaining <= 0 || skipInFlightRef.current) return
        skipInFlightRef.current = true
        void (async () => {
            try {
                const left = await consumeRoundSkip('hangul')
                if (left == null) {
                    setSkipsRemaining(0)
                    return
                }
                setSkipsRemaining(left)
                if (posthogConfigured) {
                    posthog.capture('hangul_game_round_skipped', {
                        skips_remaining: left,
                    })
                }
                loadNextHangul(left)
            } finally {
                skipInFlightRef.current = false
            }
        })()
    }, [hangulImage, skipsRemaining, loadNextHangul])

    const recoverFailedHangulGuess = useCallback(
        async (reason: RoundGuessFailure, guess: string): Promise<GuessVerdict | null> => {
            const attempt = () =>
                judgeRoundGuess({
                    pool: 'hangul',
                    guess,
                    imgBucket: hangulImage?.img_bucket,
                    idolId: hangulImage?.id,
                })
            if (reason === 'submit_error') {
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            if (reason === 'finished') {
                await refreshOverview().catch(() => undefined)
                const round = readActiveRound('hangul')
                if (round?.lastOutcome === 'lost' || runAwaitingPlayAgain('hangul')) {
                    setGameLost(true)
                    setShowGameOver(true)
                    setFinalStreak(endedRunStreak('hangul'))
                }
                showRoundNotice('ROUND ALREADY OVER')
                return null
            }
            if (reason === 'rejected' || reason === 'focus_error') {
                await refreshOverview().catch(() => undefined)
                const retry = await attempt()
                if (retry.ok) return retry.verdict
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            await refreshOverview().catch(() => undefined)
            if (!lostRoundNeedsFreshBind(readActiveRound('hangul'))) {
                const retry = await attempt()
                if (retry.ok) return retry.verdict
                showRoundNotice("COULDN'T CHECK GUESS")
                return null
            }
            await releaseRound('hangul', '', '', 'lost')
            clearRunEnded('hangul')
            setIsLoading(true)
            setHangulImage(null)
            const started = await loadNextHangul(undefined, undefined, undefined, true)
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
        [hangulImage, loadNextHangul, showRoundNotice],
    )

    const handleKeyPress = useCallback(
        (key: string) => {
            if (!hangulImage) return
            if (key === 'ENTER') {
                if (
                    currentGuess.trim() &&
                    guesses.some((g) => g === 'empty') &&
                    !isAnimating &&
                    !gameWon &&
                    !gameLost
                ) {
                    const normalizedGuess = currentGuess.toUpperCase().trim()
                    if (hangulGuessLock.current) return
                    hangulGuessLock.current = true
                    void (async () => {
                        try {
                    setRoundNotice(null)
                    const judged = await judgeRoundGuess({
                        pool: 'hangul',
                        guess: normalizedGuess,
                        imgBucket: hangulImage?.img_bucket,
                        idolId: hangulImage?.id,
                    })
                    const verdict = judged.ok
                        ? judged.verdict
                        : await recoverFailedHangulGuess(judged.reason, normalizedGuess)
                    if (!verdict) return
                    const isCorrect = verdict.correct
                    const matchedAnswer = (verdict.answer || normalizedGuess).toUpperCase()
                    if (matchedAnswer) setCorrectAnswer(matchedAnswer)

                    setIsAnimating(true)

                    if (!isCorrect) {
                        setLastIncorrectGuess(normalizedGuess)
                        setCurrentGuess('')

                        setTimeout(() => {
                            setIsAnimating(false)
                            setLastIncorrectGuess('')
                            setGuesses((prev) => {
                                const newGuesses = [...prev]
                                const emptyIndex = newGuesses.findIndex((g) => g === 'empty')
                                if (emptyIndex === -1) return prev
                                newGuesses[emptyIndex] = 'incorrect'
                                const remainingAfterThis = newGuesses.filter((g) => g === 'empty').length
                                if (remainingAfterThis === 0) {
                                    setTimeout(() => {
                                        const streakBeforeReset =
                                            endedRunStreak('hangul') ||
                                            hangulStats.stats.currentStreak
                                        setFinalStreak(streakBeforeReset)
                                        setGameLost(true)
                                        if (posthogConfigured) {
                                            posthog.capture('hangul_game_round_completed', {
                                                outcome: 'lost',
                                                guess_count: 3,
                                            })
                                        }
                                        if (!lossRecordedRef.current) {
                                            lossRecordedRef.current = true
                                            if (!hasTrackedCurrentGame.current && streakBeforeReset >= 1) {
                                                void trackHangulGame(streakBeforeReset)
                                                hasTrackedCurrentGame.current = true
                                            }
                                            hangulStats.updateStats()
                                        }
                                        lastStreakMilestoneRef.current = 0
                                        clearSeenHangulIdols()
                                    }, 300)
                                }
                                return newGuesses
                            })
                        }, 500)
                    } else {
                        const emptyIndex = guesses.findIndex((g) => g === 'empty')
                        setGameWon(true)
                        if (posthogConfigured) {
                            posthog.capture('hangul_game_round_completed', {
                                outcome: 'won',
                                guess_count: 3 - remainingGuesses + 1,
                            })
                        }
                        setCorrectAnswer(matchedAnswer)
                        setIsAnimating(false)
                        setCurrentGuess('')
                        setGuesses((prev) => {
                            const newGuesses = [...prev]
                            if (emptyIndex === -1) return prev
                            newGuesses[emptyIndex] = 'correct'
                            return newGuesses
                        })

                        const currentStreak = hangulStats.stats.currentStreak
                        const newStreak = currentStreak + 1
                        if (newStreak % 5 === 0) {
                            setStreakMilestone(newStreak)
                            setShowStreakPopup(true)
                        }
                        hangulStats.updateStats()
                    }
                        } finally {
                            hangulGuessLock.current = false
                        }
                    })()
                }
            } else if (key === '✕') {
                if (!gameWon && !gameLost) {
                    setRoundNotice(null)
                    setCurrentGuess((prev) => prev.slice(0, -1))
                }
            } else if (/^[A-Z0-9]$/.test(key)) {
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
            currentGuess,
            guesses,
            isAnimating,
            gameWon,
            gameLost,
            hangulImage,
            lastIncorrectGuess,
            hangulStats,
            remainingGuesses,
            recoverFailedHangulGuess,
        ]
    )

    // Physical keyboard support
    useEffect(() => {
        const handlePhysicalKeyPress = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement
            if (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable
            ) {
                return
            }
            const key = event.key.toUpperCase()
            if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z0-9]$/.test(key)) {
                event.preventDefault()
            }
            if (key === 'ENTER') {
                handleKeyPress('ENTER')
            } else if (key === 'BACKSPACE') {
                handleKeyPress('✕')
            } else if (/^[A-Z0-9]$/.test(key)) {
                handleKeyPress(key)
            }
        }
        window.addEventListener('keydown', handlePhysicalKeyPress)
        return () => window.removeEventListener('keydown', handlePhysicalKeyPress)
    }, [handleKeyPress])

    // Initial load
    const hasLoadedInitialRef = useRef(false)
    const hangulResumeKeyRef = useRef('')

    useEffect(() => {
        const resume = () => {
            // Play Again releases the lost round first, which still reads as lost.
            if (!playerReady() || restartingRef.current) return
            const resumedFilter = getHangulSavedFilter()
            setGroupFilter(resumedFilter)

            if (runAwaitingPlayAgain('hangul')) {
                setIsLoading(false)
                setFinalStreak(endedRunStreak('hangul'))
                setGameLost(true)
                setShowGameOver(true)
                hasLoadedInitialRef.current = true
                return
            }

            if (!getHangulGame()) {
                setIsLoading(false)
                hasLoadedInitialRef.current = true
                return
            }

            const saved = getHangulGame()
            const resumeKey = `${saved?.imgBucket ?? ''}:${(saved?.guesses ?? []).join(',')}`
            if (hasLoadedInitialRef.current && resumeKey === hangulResumeKeyRef.current) return
            hangulResumeKeyRef.current = resumeKey
            // The guess handler applies this player's own guess. Reloading it
            // here as well would count it twice.
            if (hasLoadedInitialRef.current && hangulGuessLock.current) return
            hasLoadedInitialRef.current = true
            loadHangulRef.current = false
            if (loadHangulRefFunc.current) {
                void loadHangulRefFunc.current(resumedFilter)
            }
            resetGuessTimer()
        }
        resume()
        return subscribePlayer(resume)
    }, [])

    // Window dimensions for confetti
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

    // Auto advance after win/loss
    useEffect(() => {
        if (gameWon || gameLost) {
            if (gameLost) {
                const timer = setTimeout(() => {
                    setShowGameOver(true)
                }, 2000)
                return () => clearTimeout(timer)
            } else {
                const delay = showStreakPopup ? 2400 : 2000
                const timer = setTimeout(() => {
                    loadNextHangul()
                }, delay)
                return () => clearTimeout(timer)
            }
        }
    }, [gameWon, gameLost, loadNextHangul, showStreakPopup])

    // Focus the issued idol once. Guess edits must not call this again.
    useEffect(() => {
        if (!hangulImage || gameWon || gameLost) {
            issuedFocusBucketRef.current = null
        }
        if (
            hangulImage &&
            !gameWon &&
            !gameLost &&
            guesses.length === 3 &&
            guessesLoadedRef.current &&
            currentImageBucketRef.current === hangulImage.img_bucket &&
            !justLoadedGuessesRef.current
        ) {
            const allEmpty = guesses.every((g) => g === 'empty')
            const lostRound =
                guesses.length > 0 && guesses.every((g) => g === 'incorrect')
            if (
                allEmpty ||
                lostRound ||
                runAwaitingPlayAgain('hangul') ||
                issuedFocusBucketRef.current === hangulImage.img_bucket
            ) {
                return
            }
            issuedFocusBucketRef.current = hangulImage.img_bucket
            const issuedKey = hangulImage.id > 0 ? String(hangulImage.id) : hangulImage.img_bucket
            void focusIssuedIdol('hangul', issuedKey).then((status) => {
                if (status !== 'focused') void refreshOverview().catch(() => undefined)
            })
        }
    }, [
        hangulImage,
        gameWon,
        gameLost,
        guesses,
    ])

    const revealGroup = useCallback(async () => {
        if (imageRevealed) return
        const groupName = await revealHangulGroup()
        if (!groupName) return
        setHangulImage((current) => (current ? { ...current, group_name: groupName } : current))
        setImageRevealed(true)
    }, [imageRevealed])

    const handleStart = useCallback((filter: GroupFilter) => {
        if (posthogConfigured) {
            posthog.capture('hangul_game_started', { group_filter: filter })
        }
        clearRunEnded('hangul')
        setGroupFilter(filter)
        void savePlayerSettings({ hangul_group_filter: filter })
        return (async () => {
            await flushPlayerSettingsNow()
            if (loadHangulRefFunc.current) {
                await loadHangulRefFunc.current(filter)
            }
        })()
    }, [])

    return {
        // Core state
        isLoading,
        hangulImage,
        hangulName,
        remainingGuesses,
        gameWon,
        gameLost,
        guesses,
        // Input state
        currentGuess,
        correctAnswer,
        lastIncorrectGuess,
        isAnimating,
        handleKeyPress,
        // Image reveal
        imageRevealed,
        revealGroup,
        setImageRevealed,
        // UI state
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
        // Streak
        showStreakPopup,
        streakMilestone,
        setShowStreakPopup,
        setStreakMilestone,
        // Game over
        showGameOver,
        handlePlayAgain,
        handleSkip,
        loadNextHangul,
        skipsRemaining,
        finalStreak,
        // Stats
        hangulCurrentStreak: hangulStats.stats.currentStreak,
        hangulMaxStreak: hangulStats.stats.maxStreak,
        hangulStatsData: hangulStats.stats,
        hangulStatsLoaded: hangulStats.isLoaded,
        // Filter
        groupFilter,
        handleStart,
        roundNotice,
    }
}
