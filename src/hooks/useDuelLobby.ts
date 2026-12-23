'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import { useDuelHeartbeat } from '@/hooks/useDuelHeartbeat'
import {
    getDuelLobby,
    kickDuelMember,
    leaveDuelLobby,
    setDuelTeam,
    startDuelLobby,
    updateDuelLobby,
} from '@/lib/duels/api'
import { duelErrorMessage } from '@/lib/duels/errors'
import { resolveOnline } from '@/lib/duels/presence'
import {
    ensureRealtimeAuth,
    subscribeDuelLobby,
    subscribeDuelUser,
    type DuelSocketStatus,
} from '@/lib/duels/realtime'
import { inProgressMatchId, isMatchPlayer, openDuelMatch } from '@/lib/duels/resume'
import { withCreatorFlags } from '@/lib/duels/creatorFlags'
import { withPlayerBadges } from '@/lib/duels/playerBadges'
import type { DuelConfig, DuelLobby } from '@/lib/duels/types'

export { duelRematchKey } from '@/lib/duels/resume'

export const LEFT_OUT_NOTICE =
    "A match started without you (you were away). You'll be in the next one."

export function lobbyCanStart(lobby: DuelLobby, online: (userId: string) => boolean | null) {
    const present = (team: 1 | 2) =>
        lobby.members.some((member) => member.team === team && online(member.user_id) !== false)
    return present(1) && present(2)
}

export function lobbyAbsentCount(lobby: DuelLobby, online: (userId: string) => boolean | null) {
    return lobby.members.filter((member) => online(member.user_id) === false).length
}

function includesPlayer(players: string[] | undefined, userId: string) {
    if (!players) return true
    return players.includes(userId)
}

export function useDuelLobby(code: string) {
    const { profile, ready } = useAuth()
    const router = useRouter()
    const [lobby, setLobby] = useState<DuelLobby | null>(null)
    const [connection, setConnection] = useState<DuelSocketStatus>('connecting')
    const [error, setError] = useState('')
    const [actionError, setActionError] = useState('')
    const [notice, setNotice] = useState('')
    const [starting, setStarting] = useState(false)
    const [kicked, setKicked] = useState(false)
    const [generation, setGeneration] = useState(0)
    const startingRef = useRef(false)
    const noticeRef = useRef(false)
    const statusRef = useRef('')
    const enteredRef = useRef('')
    const myId = profile?.id ?? ''
    const presence = useDuelHeartbeat({
        lobbyId: lobby?.id,
        enabled: !!lobby && lobby.status === 'open' && !kicked,
    })
    const syncRef = useRef(presence.sync)
    syncRef.current = presence.sync

    const openMatch = useCallback(
        (matchId: string, lobbyCode: string) => {
            openDuelMatch(router, matchId, lobbyCode)
        },
        [router]
    )

    const showLeftOut = useCallback(() => {
        noticeRef.current = true
        startingRef.current = false
        setStarting(false)
        setNotice(LEFT_OUT_NOTICE)
    }, [])

    const enterMatch = useCallback(
        (matchId: string, lobbyCode: string) => {
            if (!matchId || enteredRef.current === matchId) return
            enteredRef.current = matchId
            noticeRef.current = false
            setNotice('')
            setStarting(true)
            openMatch(matchId, lobbyCode)
        },
        [openMatch]
    )

    const playingIn = useCallback(
        (matchId: string) => isMatchPlayer(matchId, myId),
        [myId]
    )

    useEffect(() => {
        if (!ready || !myId || !code || kicked) return
        let cancelled = false
        let unsubscribe = () => {}
        let unsubscribeUser = () => {}
        let removeWake = () => {}
        let status: DuelSocketStatus = 'connecting'
        let lobbyId = ''
        let resyncToken = 0
        let resyncTimer = 0

        const remember = (snapshot: DuelLobby) => {
            const previous = statusRef.current
            statusRef.current = snapshot.status
            if (snapshot.server_now) syncRef.current(snapshot.server_now)
            if (
                snapshot.status === 'open' &&
                (previous === 'in_match' || (noticeRef.current && !snapshot.match_id))
            ) {
                noticeRef.current = false
                setNotice('')
            }
            setLobby(snapshot)
            return previous
        }

        const considerMatch = (snapshot: DuelLobby) => {
            const matchId = inProgressMatchId(snapshot)
            if (!matchId || noticeRef.current || enteredRef.current === matchId) return
            void playingIn(matchId).then((playing) => {
                if (cancelled || noticeRef.current || enteredRef.current === matchId) return
                if (playing) enterMatch(matchId, snapshot.code)
                else showLeftOut()
            })
        }

        const applySnapshot = (snapshot: DuelLobby) => {
            if (cancelled) return
            const previous = remember(snapshot)
            if (inProgressMatchId(snapshot) && previous !== 'in_match') considerMatch(snapshot)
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
            const matchId = inProgressMatchId(snapshot)
            if (matchId) {
                remember(snapshot)
                const playing = await playingIn(matchId)
                if (cancelled) return
                if (playing) {
                    enterMatch(matchId, snapshot.code)
                    return
                }
                showLeftOut()
            }
            let live = false
            const queued: DuelLobby[] = []
            const applyLobby = (next: DuelLobby) => {
                void withCreatorFlags(next)
                    .then((marked) => withPlayerBadges(marked))
                    .then((marked) => {
                        if (!cancelled) applySnapshot(marked)
                    })
            }
            const onStatus = (next: DuelSocketStatus) => {
                const previous = status
                status = next
                setConnection(next)
                const wokeUp =
                    (next === 'open' && previous === 'reconnecting') ||
                    (next === 'reconnecting' && (previous === 'open' || previous === 'connecting'))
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
                    applyLobby(next)
                },
                onMatchStarted: (startedId, players) => {
                    if (!includesPlayer(players, myId)) {
                        statusRef.current = 'in_match'
                        showLeftOut()
                        return
                    }
                    enterMatch(startedId, snapshot.code)
                },
                onStatus,
            })
            unsubscribeUser = subscribeDuelUser(myId, {
                onMatchFound: () => undefined,
                onKicked: (kickedLobby) => {
                    if (kickedLobby !== lobbyId) return
                    setKicked(true)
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
            if (!matchId) remember(snapshot)
            live = true
            for (const next of queued) applyLobby(next)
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
    }, [ready, myId, code, enterMatch, generation, kicked, playingIn, showLeftOut])

    const run = useCallback(
        async (action: () => Promise<DuelLobby>) => {
            try {
                const next = await action()
                const previous = statusRef.current
                statusRef.current = next.status
                if (next.server_now) syncRef.current(next.server_now)
                setLobby(next)
                const matchId = inProgressMatchId(next)
                if (matchId && previous !== 'in_match' && !noticeRef.current) {
                    const playing = await playingIn(matchId)
                    if (playing) enterMatch(matchId, next.code)
                    else showLeftOut()
                }
                setActionError('')
                return true
            } catch (err) {
                setActionError(duelErrorMessage(err))
                return false
            }
        },
        [enterMatch, playingIn, showLeftOut]
    )

    const reconnect = useCallback(() => {
        const matchId = lobby ? inProgressMatchId(lobby) : ''
        if (matchId && lobby && !noticeRef.current) {
            void playingIn(matchId).then((playing) => {
                if (playing) enterMatch(matchId, lobby.code)
                else showLeftOut()
            })
            return
        }
        setGeneration((value) => value + 1)
    }, [enterMatch, lobby, playingIn, showLeftOut])

    const memberOnline = useCallback(
        (userId: string): boolean | null => {
            if (!lobby) return null
            const member = lobby.members.find((item) => item.user_id === userId)
            return resolveOnline({
                self: userId === myId,
                visible: presence.visible,
                lastSeen: member?.last_seen_at,
                reported: presence.seen[userId],
                serverFlag: member?.online,
                nowMs: presence.nowMs,
                onlineSeconds: lobby.online_seconds ?? presence.onlineSeconds,
            })
        },
        [lobby, myId, presence.nowMs, presence.onlineSeconds, presence.seen, presence.visible]
    )

    const canStart = lobby ? lobbyCanStart(lobby, memberOnline) : false
    const absentCount = lobby ? lobbyAbsentCount(lobby, memberOnline) : 0

    return {
        lobby,
        myId,
        isHost: !!lobby && lobby.host_id === myId,
        canStart,
        absentCount,
        memberOnline,
        notice,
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
            setActionError('')
            try {
                const started = await startDuelLobby(lobby.id)
                if (!includesPlayer(started.players, myId)) {
                    showLeftOut()
                    return
                }
                enterMatch(started.match_id, lobby.code)
            } catch (err) {
                startingRef.current = false
                setStarting(false)
                setActionError(duelErrorMessage(err))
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
