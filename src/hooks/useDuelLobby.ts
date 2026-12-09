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
import { inProgressMatchId, openDuelMatch } from '@/lib/duels/resume'
import type { DuelConfig, DuelLobby } from '@/lib/duels/types'

export { duelRematchKey } from '@/lib/duels/resume'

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
    const [generation, setGeneration] = useState(0)
    const startingRef = useRef(false)
    const myId = profile?.id ?? ''

    const openMatch = useCallback(
        (matchId: string, lobbyCode: string) => {
            openDuelMatch(router, matchId, lobbyCode)
        },
        [router]
    )

    const follow = useCallback(
        (snapshot: DuelLobby) => {
            const matchId = inProgressMatchId(snapshot)
            if (!matchId) return false
            setStarting(true)
            openMatch(matchId, snapshot.code)
            return true
        },
        [openMatch]
    )

    useEffect(() => {
        if (!ready || !myId || !code) return
        let cancelled = false
        let unsubscribe = () => {}
        let unsubscribeUser = () => {}
        let removeWake = () => {}
        let status: DuelSocketStatus = 'connecting'
        let lobbyId = ''
        let resyncToken = 0
        let resyncTimer = 0

        const applySnapshot = (snapshot: DuelLobby) => {
            if (cancelled) return
            setLobby(snapshot)
            follow(snapshot)
        }

        const resync = () => {
            const token = ++resyncToken
            void getDuelLobby(code)
                .then((snapshot) => {
                    if (cancelled || token !== resyncToken) return
                    applySnapshot(snapshot)
                })
                .catch(() => undefined)
        }

        const scheduleResync = () => {
            if (document.visibilityState === 'hidden') return
            window.clearTimeout(resyncTimer)
            resyncTimer = window.setTimeout(resync, 150)
        }

        const load = async () => {
            const authReady = ensureRealtimeAuth()
            const snapshot = await getDuelLobby(code)
            void authReady.catch(() => undefined)
            if (cancelled) return
            lobbyId = snapshot.id
            if (inProgressMatchId(snapshot)) {
                applySnapshot(snapshot)
                return
            }
            let live = false
            const queued: DuelLobby[] = []
            const onStatus = (next: DuelSocketStatus) => {
                const previous = status
                status = next
                setConnection(next)
                const wokeUp =
                    (next === 'open' && previous === 'reconnecting') ||
                    (next === 'reconnecting' &&
                        (previous === 'open' || previous === 'connecting'))
                if (wokeUp) resync()
            }
            const onWake = () => scheduleResync()
            document.addEventListener('visibilitychange', onWake)
            window.addEventListener('focus', onWake)
            window.addEventListener('pageshow', onWake)
            removeWake = () => {
                window.clearTimeout(resyncTimer)
                document.removeEventListener('visibilitychange', onWake)
                window.removeEventListener('focus', onWake)
                window.removeEventListener('pageshow', onWake)
            }
            unsubscribe = subscribeDuelLobby(snapshot.id, myId, {
                onLobby: (next) => {
                    if (!live) {
                        queued.push(next)
                        return
                    }
                    applySnapshot(next)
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
                removeWake()
                unsubscribe()
                unsubscribeUser()
                return
            }
            setLobby(snapshot)
            live = true
            for (const next of queued) applySnapshot(next)
        }

        void load().catch((err) => {
            if (!cancelled) setError(duelErrorMessage(err))
        })
        return () => {
            cancelled = true
            window.clearTimeout(resyncTimer)
            removeWake()
            unsubscribe()
            unsubscribeUser()
        }
    }, [ready, myId, code, openMatch, follow, generation])

    const run = useCallback(
        async (action: () => Promise<DuelLobby>) => {
            try {
                const next = await action()
                setLobby(next)
                follow(next)
                setActionError('')
                return true
            } catch (err) {
                setActionError(duelErrorMessage(err))
                return false
            }
        },
        [follow]
    )

    const reconnect = useCallback(() => {
        const matchId = lobby ? inProgressMatchId(lobby) : ''
        if (matchId && lobby) {
            setStarting(true)
            openMatch(matchId, lobby.code)
        }
        setGeneration((value) => value + 1)
    }, [lobby, openMatch])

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
        reconnect,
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
