'use client'

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { useDuelHeartbeat } from '@/hooks/useDuelHeartbeat'
import { useServerClock } from '@/hooks/useServerClock'
import {
    forfeitDuel,
    getDuelState,
    markDuelReady,
    resolveDuelRound,
    submitDuelClassicGuess,
    submitDuelGuess,
    submitDuelEncoreGuess,
} from '@/lib/duels/api'
import { COUNTDOWN_SECONDS, INTERMISSION_SECONDS } from '@/lib/duels/constants'
import { pressureSecondsFor } from '@/lib/duels/config'
import {
    createGuessOutbox,
    flushGuessOutbox,
    GUESS_BATCH_MS,
    pushGuess,
} from '@/lib/duels/guessBroadcast'
import { duelRematchKey } from '@/hooks/useDuelLobby'
import { duelErrorCode, duelErrorMessage } from '@/lib/duels/errors'
import {
    ensureRealtimeAuth,
    publishPlayerGuessed,
    subscribeDuelMatch,
    whenDuelSocketReady,
    type DuelSocketStatus,
} from '@/lib/duels/realtime'
import { resolveOnline } from '@/lib/duels/presence'
import { withCreatorFlags } from '@/lib/duels/creatorFlags'
import { getImageUrl } from '@/lib/supabase'
import type {
    DuelGuessResult,
    DuelMatchEvent,
    DuelPublicIdol,
    DuelState,
    GuessFeedItem,
} from '@/lib/duels/types'
import { parseRankedMap, type RankedResult } from '@/lib/ranked/types'
import type { ImageMode } from '@/utils/difficulty'

export type DuelPhase =
    | 'loading'
    | 'waiting'
    | 'countdown'
    | 'playing'
    | 'resolving'
    | 'intermission'
    | 'final_result'
    | 'finished'

const FINAL_RESULT_MS = INTERMISSION_SECONDS * 1000
const READY_WAIT_MS = 4000

interface Model {
    duel: DuelState | null
    feed: GuessFeedItem[]
    error: string | null
    holdUntil: number
    ranked: Record<string, RankedResult> | null
}

type Action =
    | { type: 'snapshot'; duel: DuelState }
    | { type: 'event'; event: DuelMatchEvent; selfId: string; now: number }
    | { type: 'guess_result'; guess: string; result: DuelGuessResult; selfId: string; now: number }
    | { type: 'error'; error: string | null }

function feedId(userId: string, roundNo: number, guessCount: number) {
    return `${userId}:${roundNo}:${guessCount}`
}

function playerName(duel: DuelState | null, userId: string) {
    return duel?.players.find((player) => player.user_id === userId)?.nickname ?? 'Player'
}

function wrongGuessText(name: string, count: number, max: number | null | undefined) {
    if (max == null) return `${name} guessed wrong`
    return `${name} guessed wrong (${count}/${max})`
}

function pushFeed(feed: GuessFeedItem[], item: GuessFeedItem) {
    if (feed.some((entry) => entry.id === item.id)) return feed
    return [...feed, item].slice(-20)
}

function pressureDeadline(
    now: number,
    currentIso: string,
    incomingIso: string | null,
    starting: boolean,
    pressureSeconds: number
) {
    const cap = now + pressureSeconds * 1000
    const current = Date.parse(currentIso)
    const incoming = incomingIso ? Date.parse(incomingIso) : NaN
    if (!starting) return Number.isFinite(incoming) && incomingIso ? incomingIso : currentIso
    const next = Number.isFinite(incoming) ? Math.min(incoming, cap) : cap
    const bounded = Number.isFinite(current) ? Math.min(current, next) : next
    return new Date(bounded).toISOString()
}

function withGuess(duel: DuelState, selfId: string, guess: string, result: DuelGuessResult, now: number): DuelState {
    const round = duel.current_round
    if (!round || round.round_no !== (result.resolved_state?.last_result?.round_no ?? round.round_no)) {
        if (result.resolved_state) return result.resolved_state
    }
    if (!round) return result.resolved_state ?? duel
    const guesses = [...round.my_guesses, guess]
    const correctPlayers = result.correct
        ? [...new Set([...round.correct_players, selfId])]
        : round.correct_players
    const playersDone = result.done ? [...new Set([...round.players_done, selfId])] : round.players_done
    const incoming = result.feedback
    const mine = round.my_feedback ?? []
    const myFeedback = incoming
        ? 'id' in incoming
            ? mine.some((item) => 'id' in item && item.id === incoming.id)
                ? mine
                : [...mine, incoming]
            : [...mine, incoming]
        : round.my_feedback
    return {
        ...duel,
        current_round: {
            ...round,
            my_guesses: guesses,
            my_feedback: myFeedback,
            my_done: result.done,
            deadline: pressureDeadline(
                now,
                round.deadline,
                result.deadline,
                result.correct && round.correct_players.length === 0,
                pressureSecondsFor(duel.config)
            ),
            correct_players: correctPlayers,
            players_done: playersDone,
        },
    }
}

function holdFor(previous: DuelState | null, next: DuelState, currentHold: number) {
    if (currentHold > Date.now()) return currentHold
    if (!previous || previous.status !== 'active') return currentHold
    const previousNo = previous.last_result?.round_no ?? 0
    const nextNo = next.last_result?.round_no ?? 0
    if (nextNo <= previousNo) return currentHold
    const ended = next.status !== 'active' || !next.current_round
    return ended ? Date.now() + FINAL_RESULT_MS : currentHold
}

function reduce(model: Model, action: Action): Model {
    if (action.type === 'error') return { ...model, error: action.error }
    if (action.type === 'snapshot') {
        const current = model.duel
        const currentRound = current?.current_round?.round_no ?? 0
        const incomingRound = action.duel.current_round?.round_no ?? 0
        if (
            current &&
            current.status === 'active' &&
            action.duel.status === 'active' &&
            incomingRound < currentRound
        ) {
            return model
        }
        return {
            ...model,
            duel: action.duel,
            error: null,
            holdUntil: holdFor(current, action.duel, model.holdUntil),
        }
    }
    if (action.type === 'guess_result') {
        const duel = model.duel
        if (!duel) return model
        if (action.result.resolved_state) {
            const resolved = action.result.resolved_state
            return {
                ...model,
                duel: resolved,
                holdUntil: holdFor(duel, resolved, model.holdUntil),
                error: null,
            }
        }
        const count = (duel.current_round?.my_guesses.length ?? 0) + 1
        const text = action.result.correct
            ? `${playerName(duel, action.selfId)} got it`
            : wrongGuessText(playerName(duel, action.selfId), count, duel.current_round?.max_guesses)
        return {
            ...model,
            duel: withGuess(duel, action.selfId, action.guess, action.result, action.now),
            feed: pushFeed(model.feed, {
                id: feedId(action.selfId, duel.current_round?.round_no ?? 0, count),
                userId: action.selfId,
                text,
            }),
            error: null,
        }
    }

    const event = action.event
    const duel = model.duel
    if (!duel) return model
    if (event.type === 'player_guessed') {
        if (!event.user_id || event.user_id === action.selfId) return model
        if (!duel.players.some((player) => player.user_id === event.user_id)) return model
        const round = duel.current_round
        const matching = round != null && round.round_no === event.round_no ? round : null
        const started = matching ? Date.parse(matching.starts_at) : NaN
        const seconds =
            event.seconds ??
            (event.correct && Number.isFinite(started)
                ? Math.round((action.now - started) / 100) / 10
                : null)
        const text = event.correct
            ? `${playerName(duel, event.user_id)} got it${seconds == null ? '' : ` in ${seconds}s`}`
            : wrongGuessText(playerName(duel, event.user_id), event.guess_count, matching?.max_guesses)
        const finished =
            event.done ??
            (event.correct || (matching?.max_guesses != null && event.guess_count >= matching.max_guesses))
        let nextRound = round
        if (matching) {
            const deadline = pressureDeadline(
                action.now,
                matching.deadline,
                event.deadline,
                event.correct && !matching.correct_players.includes(event.user_id),
                pressureSecondsFor(duel.config)
            )
            nextRound = {
                ...matching,
                deadline,
                players_done: finished
                    ? [...new Set([...matching.players_done, event.user_id])]
                    : matching.players_done,
                correct_players: event.correct
                    ? [...new Set([...matching.correct_players, event.user_id])]
                    : matching.correct_players,
            }
        }
        return {
            ...model,
            duel: { ...duel, current_round: nextRound },
            feed: pushFeed(model.feed, {
                id: feedId(event.user_id, event.round_no, event.guess_count),
                userId: event.user_id,
                text,
            }),
        }
    }
    if (event.type === 'round_resolved') {
        const resolvedNo = event.result.round_no
        if ((duel.last_result?.round_no ?? 0) >= resolvedNo) return model
        const currentNo = duel.current_round?.round_no ?? 0
        const next = event.next_round
        const nextNo = next?.round_no ?? 0
        if (next && currentNo > nextNo) return model
        if (!next && currentNo > resolvedNo) return model
        const ended = !next
        const alreadyOnNext = next != null && currentNo === nextNo
        return {
            ...model,
            holdUntil: ended ? Date.now() + FINAL_RESULT_MS : model.holdUntil,
            duel: {
                ...duel,
                team_hp: event.result.team_hp,
                last_result: event.result,
                current_round: alreadyOnNext ? duel.current_round : next,
            },
        }
    }
    if (event.type === 'match_finished') {
        return {
            ...model,
            ranked: parseRankedMap(event.ranked) ?? model.ranked,
            duel: {
                ...duel,
                status: 'finished',
                winner_team: event.winner_team,
                team_hp: event.team_hp,
                current_round: null,
            },
        }
    }
    if (event.type === 'player_ready') {
        return {
            ...model,
            duel: {
                ...duel,
                players: duel.players.map((player) =>
                    player.user_id === event.user_id ? { ...player, ready: true } : player
                ),
            },
        }
    }
    if (event.type === 'match_ready') {
        const round = duel.current_round
        if (!round || round.round_no !== event.round_no || !event.starts_at || !event.deadline) {
            return model
        }
        if (Date.parse(event.starts_at) >= Date.parse(round.starts_at)) return model
        return {
            ...model,
            duel: {
                ...duel,
                current_round: {
                    ...round,
                    starts_at: event.starts_at,
                    deadline: event.deadline,
                },
            },
        }
    }
    if (event.type === 'player_left') {
        return {
            ...model,
            duel: {
                ...duel,
                players: duel.players.map((player) =>
                    player.user_id === event.user_id ? { ...player, left: true } : player
                ),
            },
        }
    }
    return model
}

function initial(): Model {
    return { duel: null, feed: [], error: null, holdUntil: 0, ranked: null }
}

function activePlayers(duel: DuelState | null) {
    const count = duel?.players.filter((player) => !player.left).length ?? 0
    return count > 0 ? count : 1
}

function partyGuesses(matchId: string, duel: DuelState | null) {
    if (activePlayers(duel) > 2) return true
    try {
        return window.sessionStorage.getItem(duelRematchKey(matchId)) != null
    } catch {
        return false
    }
}

function sleep(ms: number) {
    return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function preloadFrame(url: string) {
    if (!url) return Promise.resolve()
    return new Promise<void>((resolve) => {
        const image = new window.Image()
        image.onload = () => resolve()
        image.onerror = () => resolve()
        image.src = url
    })
}

function firstFrameUrl(idol: DuelPublicIdol, imageMode: ImageMode) {
    return getImageUrl(
        idol.group_type,
        idol.img_bucket,
        imageMode === 'zoom' ? 'clear' : 1,
        'unlimited',
        idol.group_category,
        idol.base64_group
    )
}

export function useDuelMatch(matchId: string) {
    const router = useRouter()
    const { profile, ready } = useAuth()
    const { now, sync } = useServerClock()
    const [model, dispatch] = useReducer(reduce, undefined, initial)
    const [connection, setConnection] = useState<DuelSocketStatus>('connecting')
    const [generation, setGeneration] = useState(0)
    const connectionRef = useRef<DuelSocketStatus>('connecting')
    connectionRef.current = connection
    const [tick, setTick] = useState(0)
    const modelRef = useRef(model)
    modelRef.current = model
    const syncRef = useRef(sync)
    syncRef.current = sync
    const nowRef = useRef(now)
    nowRef.current = now
    const resolveKey = useRef('')
    const readyFor = useRef('')
    const syncedStart = useRef('')
    const selfId = profile?.id ?? ''
    const presence = useDuelHeartbeat({
        matchId,
        enabled: model.duel?.status === 'active',
    })
    const outbox = useRef(createGuessOutbox())
    const batchTimer = useRef<number | null>(null)

    const clearBatchTimer = useCallback(() => {
        if (batchTimer.current == null) return
        window.clearTimeout(batchTimer.current)
        batchTimer.current = null
    }, [])

    const announceGuess = useCallback(
        (roundNo: number, correct: boolean, attempt: number) => {
            if (!selfId) return
            const players = activePlayers(modelRef.current.duel)
            const queued = pushGuess(outbox.current, {
                party: partyGuesses(matchId, modelRef.current.duel),
                userId: selfId,
                round: roundNo,
                correct,
                attempt,
                at: Date.now(),
            })
            if (!queued.armTimer) clearBatchTimer()
            for (const payload of queued.payloads) publishPlayerGuessed(matchId, payload, players)
            if (queued.armTimer && batchTimer.current == null) {
                batchTimer.current = window.setTimeout(() => {
                    batchTimer.current = null
                    const payload = flushGuessOutbox(outbox.current)
                    if (payload) publishPlayerGuessed(matchId, payload, activePlayers(modelRef.current.duel))
                }, GUESS_BATCH_MS)
            }
        },
        [clearBatchTimer, matchId, selfId]
    )

    const applySnapshot = useCallback((duel: DuelState) => {
        syncRef.current(duel.server_now)
        dispatch({ type: 'snapshot', duel })
        void withCreatorFlags(duel).then((marked) => {
            if (marked !== duel) dispatch({ type: 'snapshot', duel: marked })
        })
    }, [])

    useEffect(() => {
        if (!ready || !selfId || !matchId) return
        let cancelled = false
        let unsubscribe = () => {}
        let status = ''
        const load = async (resubscribe: boolean) => {
            const authReady = ensureRealtimeAuth()
            let live = false
            const queued: DuelMatchEvent[] = []
            const applyEvent = (event: DuelMatchEvent) => {
                if ('server_now' in event && event.server_now) syncRef.current(event.server_now)
                if (event.type === 'player_joined') {
                    void getDuelState(matchId)
                        .then((duel) => {
                            if (!cancelled) applySnapshot(duel)
                        })
                        .catch(() => undefined)
                    return
                }
                dispatch({ type: 'event', event, selfId, now: nowRef.current() })
            }
            if (resubscribe) {
                unsubscribe = subscribeDuelMatch(matchId, selfId, {
                    onEvent: (event) => {
                        if (!live) {
                            queued.push(event)
                            return
                        }
                        applyEvent(event)
                    },
                    onStatus: (next) => {
                        const previous = status
                        status = next
                        setConnection(next)
                        if (next === 'open' && previous === 'reconnecting') {
                            void getDuelState(matchId).then(applySnapshot).catch(() => undefined)
                        }
                    },
                })
            }
            const duel = await getDuelState(matchId)
            void authReady.catch(() => undefined)
            if (cancelled) {
                unsubscribe()
                return
            }
            applySnapshot(duel)
            live = true
            for (const event of queued) applyEvent(event)
        }
        void load(true).catch((error) => {
            if (cancelled) return
            if (duelErrorCode(error) === 'not_member') {
                let lobbyCode = ''
                try {
                    lobbyCode = window.sessionStorage.getItem(duelRematchKey(matchId)) ?? ''
                } catch {
                    lobbyCode = ''
                }
                if (lobbyCode) {
                    router.replace(`/party/${lobbyCode}`)
                    return
                }
            }
            dispatch({ type: 'error', error: duelErrorMessage(error) })
        })
        return () => {
            cancelled = true
            unsubscribe()
        }
    }, [ready, selfId, matchId, applySnapshot, generation, router])

    const reconnect = useCallback(() => {
        setConnection('connecting')
        setGeneration((value) => value + 1)
    }, [])

    useEffect(() => {
        if (!ready || !selfId || !matchId) return
        let timer = 0
        let token = 0
        const onWake = () => {
            if (document.visibilityState === 'hidden') return
            window.clearTimeout(timer)
            timer = window.setTimeout(() => {
                const current = ++token
                if (connectionRef.current !== 'open') {
                    setGeneration((value) => value + 1)
                    return
                }
                void getDuelState(matchId)
                    .then((duel) => {
                        if (current !== token) return
                        applySnapshot(duel)
                    })
                    .catch(() => undefined)
            }, 150)
        }
        document.addEventListener('visibilitychange', onWake)
        window.addEventListener('focus', onWake)
        window.addEventListener('pageshow', onWake)
        return () => {
            token += 1
            window.clearTimeout(timer)
            document.removeEventListener('visibilitychange', onWake)
            window.removeEventListener('focus', onWake)
            window.removeEventListener('pageshow', onWake)
        }
    }, [ready, selfId, matchId, applySnapshot])

    useEffect(() => {
        const box = outbox.current
        return () => {
            if (batchTimer.current != null) window.clearTimeout(batchTimer.current)
            batchTimer.current = null
            const payload = flushGuessOutbox(box)
            if (payload) publishPlayerGuessed(matchId, payload, activePlayers(modelRef.current.duel))
        }
    }, [matchId])

    const matchStatus = model.duel?.status ?? ''
    const needsStats =
        (matchStatus === 'finished' || matchStatus === 'abandoned') &&
        model.duel?.player_stats == null

    useEffect(() => {
        if (!matchId || !needsStats) return
        let cancelled = false
        void getDuelState(matchId)
            .then((duel) => {
                if (!cancelled) applySnapshot(duel)
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [matchId, needsStats, applySnapshot])

    const liveMatch = model.duel?.status === 'active' ? model.duel : null
    const openingRound = liveMatch?.current_round?.round_no === 1 ? liveMatch.current_round : null
    const roundOneId = !liveMatch || !openingRound
        ? 0
        : liveMatch.config.game_mode === 'classic'
          ? -1
          : liveMatch.config.game_mode === 'encore'
            ? openingRound.encore?.preview_url
                ? -2
                : 0
            : (openingRound.idol?.id ?? 0)
    const roundOneStart =
        model.duel?.current_round?.round_no === 1 ? model.duel.current_round.starts_at : ''
    const hasResult = (model.duel?.last_result?.round_no ?? 0) > 0
    const readyCount = model.duel?.players.filter((player) => !player.left && player.ready).length ?? 0
    const playerCount = model.duel?.players.filter((player) => !player.left).length ?? 0

    useEffect(() => {
        if (!ready || !selfId || !matchId || !roundOneId || hasResult) return
        const start = modelRef.current.duel?.current_round?.starts_at
        if (start && nowRef.current() >= Date.parse(start)) return
        if (readyFor.current === matchId) return
        readyFor.current = matchId
        const duel = modelRef.current.duel
        const idol = duel?.current_round?.idol
        const imageMode = duel?.config.image_mode
        const classicRound = duel?.config.game_mode === 'classic'
        const encoreRound = duel?.config.game_mode === 'encore'
        const encorePreview = duel?.current_round?.encore?.preview_url
        if (!classicRound && !encoreRound && (!idol || !imageMode)) {
            readyFor.current = ''
            return
        }
        if (encoreRound && !encorePreview) {
            readyFor.current = ''
            return
        }
        let cancelled = false
        void (async () => {
            await Promise.race([
                Promise.all([
                    whenDuelSocketReady(`duel:${matchId}`).catch(() => undefined),
                    classicRound || encoreRound || !idol || !imageMode
                        ? Promise.resolve()
                        : preloadFrame(firstFrameUrl(idol, imageMode)),
                    encoreRound && encorePreview
                        ? fetch(encorePreview, { mode: 'cors' }).catch(() => undefined)
                        : Promise.resolve(),
                ]),
                sleep(READY_WAIT_MS),
            ])
            if (cancelled) return
            try {
                const next = await markDuelReady(matchId)
                if (!cancelled) applySnapshot(next)
            } catch (error) {
                if (readyFor.current === matchId) readyFor.current = ''
                if (!cancelled) dispatch({ type: 'error', error: duelErrorMessage(error) })
            }
        })()
        return () => {
            cancelled = true
            if (readyFor.current === matchId) readyFor.current = ''
        }
    }, [ready, selfId, matchId, roundOneId, hasResult, applySnapshot])

    useEffect(() => {
        if (!matchId || !roundOneStart || hasResult || playerCount === 0) return
        if (readyCount < playerCount) return
        if (Date.parse(roundOneStart) - nowRef.current() <= (COUNTDOWN_SECONDS + 2) * 1000) return
        const key = `${matchId}:${roundOneStart}`
        if (syncedStart.current === key) return
        syncedStart.current = key
        void getDuelState(matchId)
            .then(applySnapshot)
            .catch(() => {
                syncedStart.current = ''
            })
    }, [matchId, roundOneStart, hasResult, readyCount, playerCount, applySnapshot])

    useEffect(() => {
        const timer = window.setInterval(() => {
            const nowMs = nowRef.current()
            setTick(nowMs)
            const duel = modelRef.current.duel
            const round = duel?.current_round
            if (!duel || duel.status !== 'active' || !round) return
            if (nowMs < Date.parse(round.deadline)) return
            const key = `${round.round_no}:${round.deadline}`
            if (resolveKey.current === key) return
            resolveKey.current = key
            window.setTimeout(() => {
                void resolveDuelRound(matchId, round.round_no)
                    .then(applySnapshot)
                    .catch((error) => {
                        if (duelErrorCode(error) !== 'round_not_active') return
                        resolveKey.current = ''
                        void getDuelState(matchId).then(applySnapshot).catch(() => undefined)
                    })
            }, Math.random() * 400)
        }, 100)
        return () => window.clearInterval(timer)
    }, [matchId, applySnapshot])

    const derived = useMemo(() => {
        const duel = model.duel
        const round = duel?.current_round
        if (!duel) {
            return {
                phase: 'loading' as DuelPhase,
                secondsLeft: 0,
                secondsUntilStart: 0,
                pressured: false,
                untimed: false,
            }
        }
        const holding = model.holdUntil > Date.now() && !!duel.last_result
        if (duel.status !== 'active' || !round) {
            if (holding) {
                return {
                    phase: 'final_result' as DuelPhase,
                    secondsLeft: Math.max(0, (model.holdUntil - Date.now()) / 1000),
                    secondsUntilStart: 0,
                    pressured: false,
                    untimed: false,
                }
            }
            return {
                phase: 'finished' as DuelPhase,
                secondsLeft: 0,
                secondsUntilStart: 0,
                pressured: false,
                untimed: false,
            }
        }
        const starts = Date.parse(round.starts_at)
        const deadline = Date.parse(round.deadline)
        const countdownAt = starts - COUNTDOWN_SECONDS * 1000
        const secondsUntilStart = Math.max(0, (starts - tick) / 1000)
        const roundSeconds = duel.config.round_seconds ?? 0
        const pressureSeconds = pressureSecondsFor(duel.config)
        const fullDeadline = starts + roundSeconds * 1000
        const rush = deadline - tick <= (pressureSeconds + 10) * 1000
        const pressured = roundSeconds === 0 ? rush && tick >= starts : deadline < fullDeadline - 250
        const untimed = roundSeconds === 0 && !pressured
        if (tick < countdownAt) {
            if (!duel.last_result && round.round_no === 1) {
                return {
                    phase: 'waiting' as DuelPhase,
                    secondsLeft: Math.max(0, (countdownAt - tick) / 1000),
                    secondsUntilStart,
                    pressured: false,
                    untimed,
                }
            }
            return {
                phase: 'intermission' as DuelPhase,
                secondsLeft: Math.max(0, (countdownAt - tick) / 1000),
                secondsUntilStart,
                pressured,
                untimed,
            }
        }
        if (tick < starts) {
            return {
                phase: 'countdown' as DuelPhase,
                secondsLeft: Math.max(0, (starts - tick) / 1000),
                secondsUntilStart,
                pressured,
                untimed,
            }
        }
        if (tick < deadline) {
            return {
                phase: 'playing' as DuelPhase,
                secondsLeft: Math.max(0, (deadline - tick) / 1000),
                secondsUntilStart: 0,
                pressured,
                untimed,
            }
        }
        return {
            phase: 'resolving' as DuelPhase,
            secondsLeft: 0,
            secondsUntilStart: 0,
            pressured,
            untimed,
        }
    }, [model.duel, model.holdUntil, tick])

    const submitGuess = useCallback(
        async (guess: string) => {
            const round = modelRef.current.duel?.current_round
            if (!round || !selfId) return
            const attempt = round.my_guesses.length + 1
            try {
                const result = await submitDuelGuess(matchId, round.round_no, guess)
                if (result.resolved_state) {
                    result.resolved_state = await withCreatorFlags(result.resolved_state)
                    if (result.resolved_state.server_now) syncRef.current(result.resolved_state.server_now)
                }
                dispatch({ type: 'guess_result', guess, result, selfId, now: nowRef.current() })
                announceGuess(round.round_no, result.correct, attempt)
                return result
            } catch (error) {
                dispatch({ type: 'error', error: duelErrorMessage(error) })
                throw error
            }
        },
        [announceGuess, matchId, selfId]
    )

    const submitEncoreGuess = useCallback(
        async (guessId: number | null) => {
            const round = modelRef.current.duel?.current_round
            if (!round || !selfId) return
            const attempt = round.my_guesses.length + 1
            try {
                const result = await submitDuelEncoreGuess(matchId, round.round_no, guessId)
                if (result.resolved_state) {
                    result.resolved_state = await withCreatorFlags(result.resolved_state)
                    if (result.resolved_state.server_now) syncRef.current(result.resolved_state.server_now)
                }
                const feedback = result.feedback
                const label =
                    feedback && 'title' in feedback && feedback.title
                        ? feedback.title
                        : guessId == null
                          ? 'Skip'
                          : String(guessId)
                dispatch({
                    type: 'guess_result',
                    guess: label,
                    result,
                    selfId,
                    now: nowRef.current(),
                })
                announceGuess(round.round_no, result.correct, attempt)
                return result
            } catch (error) {
                dispatch({ type: 'error', error: duelErrorMessage(error) })
                throw error
            }
        },
        [announceGuess, matchId, selfId]
    )

    const submitClassicGuess = useCallback(
        async (guessId: number) => {
            const round = modelRef.current.duel?.current_round
            if (!round || !selfId) return
            const attempt = round.my_guesses.length + 1
            try {
                const result = await submitDuelClassicGuess(matchId, round.round_no, guessId)
                if (result.resolved_state) {
                    result.resolved_state = await withCreatorFlags(result.resolved_state)
                    if (result.resolved_state.server_now) syncRef.current(result.resolved_state.server_now)
                }
                dispatch({
                    type: 'guess_result',
                    guess: result.feedback?.name ?? String(guessId),
                    result,
                    selfId,
                    now: nowRef.current(),
                })
                announceGuess(round.round_no, result.correct, attempt)
                return result
            } catch (error) {
                dispatch({ type: 'error', error: duelErrorMessage(error) })
                throw error
            }
        },
        [announceGuess, matchId, selfId]
    )

    const syncPresence = presence.sync
    useEffect(() => {
        if (model.duel?.server_now) syncPresence(model.duel.server_now)
    }, [model.duel?.server_now, syncPresence])

    const playerOnline = useCallback(
        (userId: string): boolean | null => {
            const duel = model.duel
            const player = duel?.players.find((item) => item.user_id === userId)
            if (!player || player.left) return false
            const reportedLeft =
                Object.prototype.hasOwnProperty.call(presence.seen, userId) && presence.seen[userId] == null
            return resolveOnline({
                self: userId === selfId,
                visible: presence.visible,
                left: player.left,
                reportedLeft,
                lastSeen: player.last_seen_at,
                reported: presence.seen[userId],
                serverFlag: player.online,
                nowMs: presence.nowMs,
                onlineSeconds: duel?.online_seconds ?? presence.onlineSeconds,
            })
        },
        [model.duel, presence.nowMs, presence.onlineSeconds, presence.seen, presence.visible, selfId]
    )

    const forfeit = useCallback(async () => {
        try {
            const duel = await forfeitDuel(matchId)
            applySnapshot(duel)
        } catch (error) {
            dispatch({ type: 'error', error: duelErrorMessage(error) })
        }
    }, [matchId, applySnapshot])

    return {
        state: model.duel,
        phase: derived.phase,
        secondsLeft: derived.secondsLeft,
        secondsUntilStart: derived.secondsUntilStart,
        pressured: derived.pressured,
        untimed: derived.untimed,
        feed: model.feed,
        playerOnline,
        reconnecting: connection === 'reconnecting',
        reconnect,
        submitGuess,
        submitClassicGuess,
        submitEncoreGuess,
        forfeit,
        error: model.error,
        ranked: selfId ? (model.ranked?.[selfId] ?? null) : null,
        ready,
    }
}
