'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import {
    getDuelLobby,
    kickDuelMember,
    leaveDuelLobby,
    setDuelTeam,
    startDuelLobby,
    updateDuelLobby,
} from '@/lib/duels/api'
import { duelErrorMessage } from '@/lib/duels/errors'
import {
    ensureRealtimeAuth,
    subscribeDuelLobby,
    subscribeDuelUser,
    type DuelSocketStatus,
} from '@/lib/duels/realtime'
import type { DuelConfig, DuelLobby } from '@/lib/duels/types'

export function duelRematchKey(matchId: string) {
    return `idol-guessr-duel-rematch:${matchId}`
}

function teamCounts(lobby: DuelLobby) {
    return {
        one: lobby.members.filter((member) => member.team === 1).length,
        two: lobby.members.filter((member) => member.team === 2).length,
    }
}

export function lobbyCanStart(lobby: DuelLobby) {
    const { one, two } = teamCounts(lobby)
    return one >= 1 && two >= 1
}

export function useDuelLobby(code: string) {
    const { profile, ready } = useAuth()
    const router = useRouter()
    const [lobby, setLobby] = useState<DuelLobby | null>(null)
    const [onlineIds, setOnlineIds] = useState<string[]>([])
    const [connection, setConnection] = useState<DuelSocketStatus>('connecting')
    const [error, setError] = useState('')
    const [actionError, setActionError] = useState('')
    const [starting, setStarting] = useState(false)
    const startingRef = useRef(false)
    const myId = profile?.id ?? ''

    const openMatch = useCallback(
        (matchId: string, lobbyCode: string) => {
            window.sessionStorage.setItem(duelRematchKey(matchId), lobbyCode)
            router.push(`/duels/match/${matchId}`)
        },
        [router]
    )

    useEffect(() => {
        if (!ready || !myId || !code) return
        let cancelled = false
        let unsubscribe = () => {}
        let unsubscribeUser = () => {}
        let status = ''
        let lobbyId = ''

        const load = async () => {
            const authReady = ensureRealtimeAuth()
            const snapshot = await getDuelLobby(code)
            void authReady.catch(() => undefined)
            if (cancelled) return
            lobbyId = snapshot.id
            if (snapshot.status === 'in_match' && snapshot.match_id) {
                setLobby(snapshot)
                openMatch(snapshot.match_id, snapshot.code)
                return
            }
            let live = false
            const queued: DuelLobby[] = []
            const onStatus = (next: DuelSocketStatus) => {
                const previous = status
                status = next
                setConnection(next)
                if (next === 'open' && previous === 'reconnecting') {
                    void getDuelLobby(code).then(setLobby).catch(() => undefined)
                }
            }
            unsubscribe = subscribeDuelLobby(snapshot.id, myId, {
                onLobby: (next) => {
                    if (!live) {
                        queued.push(next)
                        return
                    }
                    setLobby(next)
                },
                onMatchStarted: (matchId) => {
                    setStarting(true)
                    openMatch(matchId, snapshot.code)
                },
                onPresence: setOnlineIds,
                onStatus,
            })
            unsubscribeUser = subscribeDuelUser(myId, {
                onMatchFound: () => undefined,
                onKicked: (kickedLobby) => {
                    if (kickedLobby !== lobbyId) return
                    setLobby(null)
                    setError('The host removed you from the lobby.')
                },
            })
            if (cancelled) {
                unsubscribe()
                unsubscribeUser()
                return
            }
            setLobby(snapshot)
            live = true
            for (const next of queued) setLobby(next)
        }

        void load().catch((err) => {
            if (!cancelled) setError(duelErrorMessage(err))
        })
        return () => {
            cancelled = true
            unsubscribe()
            unsubscribeUser()
        }
    }, [ready, myId, code, openMatch])

    const run = useCallback(async (action: () => Promise<DuelLobby>) => {
        try {
            setLobby(await action())
            setActionError('')
            return true
        } catch (err) {
            setActionError(duelErrorMessage(err))
            return false
        }
    }, [])

    const canStart = useMemo(() => (lobby ? lobbyCanStart(lobby) : false), [lobby])

    return {
        lobby,
        myId,
        isHost: !!lobby && lobby.host_id === myId,
        canStart,
        onlineIds,
        reconnecting: connection === 'reconnecting',
        error,
        actionError,
        starting,
        ready,
        changeConfig: (config: DuelConfig) => {
            if (!lobby) return
            return run(() => updateDuelLobby(lobby.id, config))
        },
        move: (userId: string, team: 1 | 2) => {
            if (!lobby) return
            return run(() => setDuelTeam(lobby.id, userId, team))
        },
        kick: (userId: string) => {
            if (!lobby) return
            return run(() => kickDuelMember(lobby.id, userId))
        },
        start: async () => {
            if (!lobby || startingRef.current) return
            startingRef.current = true
            setStarting(true)
            try {
                const { match_id: matchId } = await startDuelLobby(lobby.id)
                openMatch(matchId, lobby.code)
            } catch (err) {
                startingRef.current = false
                setStarting(false)
                setError(duelErrorMessage(err))
            }
        },
        leave: async () => {
            if (!lobby) return
            try {
                await leaveDuelLobby(lobby.id)
                router.push('/party')
            } catch (err) {
                setError(duelErrorMessage(err))
            }
        },
    }
}
