'use client'

import { supabase } from '@/lib/supabase'
import { parsePlayerGuessed, recordGuessSend, type GuessBroadcast } from '@/lib/duels/guessBroadcast'
import type { DuelLobby, DuelMatchEvent } from '@/lib/duels/types'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type DuelSocketStatus = 'connecting' | 'open' | 'reconnecting' | 'closed'

const READY_TIMEOUT_MS = 8_000

let authPromise: Promise<void> | null = null

export function ensureRealtimeAuth(): Promise<void> {
    if (!authPromise) {
        authPromise = supabase.realtime
            .setAuth()
            .then(() => undefined)
            .catch((error) => {
                authPromise = null
                throw error
            })
    }
    return authPromise
}

type Waiter = { resolve: () => void; reject: (error: Error) => void }

const openTopics = new Set<string>()
const waiters = new Map<string, Waiter[]>()
const liveChannels = new Map<string, RealtimeChannel>()

function settle(topic: string, error?: Error) {
    const pending = waiters.get(topic)
    if (!pending) return
    waiters.delete(topic)
    for (const waiter of pending) {
        if (error) waiter.reject(error)
        else waiter.resolve()
    }
}

export function whenDuelSocketReady(topic: string) {
    if (openTopics.has(topic)) return Promise.resolve()
    return new Promise<void>((resolve, reject) => {
        const waiter: Waiter = { resolve, reject }
        const pending = waiters.get(topic) ?? []
        pending.push(waiter)
        waiters.set(topic, pending)
        window.setTimeout(() => {
            const current = waiters.get(topic)
            if (!current?.includes(waiter)) return
            const next = current.filter((item) => item !== waiter)
            if (next.length === 0) waiters.delete(topic)
            else waiters.set(topic, next)
            reject(new Error('Duel connection timed out'))
        }, READY_TIMEOUT_MS)
    })
}

function payloadOf(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function openChannel(
    topic: string,
    presenceKey: string | undefined,
    bind: (channel: RealtimeChannel) => void,
    onStatus?: (status: DuelSocketStatus) => void,
    broadcastSelf = true,
): () => void {
    let channel: RealtimeChannel | null = null
    let cancelled = false
    let closedByUs = false
    let tracked = false

    const report = (status: string) => {
        let next: DuelSocketStatus | null = null
        if (status === 'SUBSCRIBED') next = 'open'
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') next = 'reconnecting'
        else if (status === 'CLOSED' && !closedByUs) next = 'reconnecting'
        if (!next) return
        if (next === 'open') {
            openTopics.add(topic)
            settle(topic)
            // TODO(party-presence): one-release compatibility. Old clients still
            // read Realtime presence, so this single track() (and the presence
            // key below) keeps them showing new-frontend users as online. Do not
            // read presence anywhere. Remove track(), `tracked`, `presenceKey`,
            // and the presence config in the follow-up that ships with
            // phase2_after_frontend.sql, which drops the presence-track policy.
            if (presenceKey && channel && !tracked) {
                tracked = true
                void channel.track({ online_at: Date.now() })
            }
        } else {
            openTopics.delete(topic)
        }
        onStatus?.(next)
    }

    void ensureRealtimeAuth()
        .then(() => {
            if (cancelled) return
            channel = supabase.channel(topic, {
                config: {
                    private: true,
                    ...(broadcastSelf ? {} : { broadcast: { self: false, ack: true } }),
                    ...(presenceKey ? { presence: { key: presenceKey } } : {}),
                },
            })
            liveChannels.set(topic, channel)
            bind(channel)
            channel.subscribe(report)
        })
        .catch(() => {
            if (!cancelled) onStatus?.('reconnecting')
        })

    return () => {
        cancelled = true
        closedByUs = true
        openTopics.delete(topic)
        if (channel && liveChannels.get(topic) === channel) liveChannels.delete(topic)
        if (channel) void supabase.removeChannel(channel)
    }
}

export function publishPlayerGuessed(matchId: string, payload: GuessBroadcast, players: number) {
    const guesses = 'g' in payload ? payload.g.length : 1
    recordGuessSend(payload.r, guesses, players)
    const channel = liveChannels.get(`duel:${matchId}`)
    if (!channel) return
    void channel.send({ type: 'broadcast', event: 'player_guessed', payload }).then((status) => {
        if (status !== 'ok') {
            console.info(`[player_guessed] send failed (${status})`)
        }
    })
}

function onBroadcast(
    channel: RealtimeChannel,
    event: string,
    handle: (payload: Record<string, unknown>) => void,
) {
    channel.on('broadcast', { event }, ({ payload }) => {
        handle(payloadOf(payload))
    })
}

export function subscribeDuelUser(
    userId: string,
    handlers: {
        onMatchFound: (matchId: string) => void
        onKicked: (lobbyId: string) => void
        onStatus?: (status: DuelSocketStatus) => void
    },
): () => void {
    return openChannel(`duel-user:${userId}`, undefined, (channel) => {
        onBroadcast(channel, 'match_found', (data) => {
            if (data.match_id) handlers.onMatchFound(String(data.match_id))
        })
        onBroadcast(channel, 'kicked', (data) => {
            if (data.lobby_id) handlers.onKicked(String(data.lobby_id))
        })
    }, handlers.onStatus)
}

function playerIds(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) return undefined
    return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

export function subscribeDuelLobby(
    lobbyId: string,
    userId: string,
    handlers: {
        onLobby: (lobby: DuelLobby) => void
        onMatchStarted: (matchId: string, players?: string[]) => void
        onStatus?: (status: DuelSocketStatus) => void
    },
): () => void {
    return openChannel(
        `duel-lobby:${lobbyId}`,
        userId,
        (channel) => {
            onBroadcast(channel, 'lobby_updated', (data) => {
                if (data.lobby) handlers.onLobby(data.lobby as DuelLobby)
            })
            onBroadcast(channel, 'match_started', (data) => {
                if (!data.match_id) return
                handlers.onMatchStarted(String(data.match_id), playerIds(data.players))
            })
        },
        handlers.onStatus,
    )
}

export function subscribeDuelMatch(
    matchId: string,
    userId: string,
    handlers: {
        onEvent: (event: DuelMatchEvent) => void
        onStatus?: (status: DuelSocketStatus) => void
    },
): () => void {
    return openChannel(
        `duel:${matchId}`,
        userId,
        (channel) => {
            onBroadcast(channel, 'player_guessed', (data) => {
                for (const guess of parsePlayerGuessed(data)) {
                    handlers.onEvent({
                        type: 'player_guessed',
                        user_id: guess.userId,
                        round_no: guess.roundNo,
                        correct: guess.correct,
                        done: guess.done,
                        guess_count: guess.attempt,
                        seconds: guess.seconds,
                        deadline: guess.deadline,
                    })
                }
            })
            onBroadcast(channel, 'round_resolved', (data) => {
                if (!data.result || typeof data.result !== 'object') return
                handlers.onEvent({ type: 'round_resolved', ...data } as DuelMatchEvent)
            })
            onBroadcast(channel, 'match_finished', (data) => {
                if (data.winner_team !== 1 && data.winner_team !== 2) return
                handlers.onEvent({ type: 'match_finished', ...data } as DuelMatchEvent)
            })
            onBroadcast(channel, 'player_left', (data) => {
                handlers.onEvent({ type: 'player_left', ...data } as DuelMatchEvent)
            })
            onBroadcast(channel, 'player_joined', (data) => {
                handlers.onEvent({
                    type: 'player_joined',
                    user_id: typeof data.user_id === 'string' ? data.user_id : undefined,
                    server_now: typeof data.server_now === 'string' ? data.server_now : undefined,
                })
            })
            onBroadcast(channel, 'player_ready', (data) => {
                handlers.onEvent({
                    type: 'player_ready',
                    user_id: String(data.user_id ?? ''),
                    server_now: typeof data.server_now === 'string' ? data.server_now : undefined,
                })
            })
            onBroadcast(channel, 'match_ready', (data) => {
                handlers.onEvent({
                    type: 'match_ready',
                    round_no: Number(data.round_no ?? 0),
                    starts_at: String(data.starts_at ?? ''),
                    deadline: String(data.deadline ?? ''),
                    server_now: typeof data.server_now === 'string' ? data.server_now : undefined,
                })
            })
        },
        handlers.onStatus,
        false,
    )
}
