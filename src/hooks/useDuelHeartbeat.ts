'use client'

import { useEffect, useRef, useState } from 'react'
import { duelHeartbeat, duelHeartbeatKeepalive } from '@/lib/duels/api'
import { duelErrorCode } from '@/lib/duels/errors'
import { DEFAULT_HEARTBEAT_SECONDS, DEFAULT_ONLINE_SECONDS, PRESENCE_TICK_MS } from '@/lib/duels/presence'
import type { DuelHeartbeat } from '@/lib/duels/types'
import { useServerClock } from '@/hooks/useServerClock'

function normalizeSeen(value: unknown): Record<string, string | null> | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const next: Record<string, string | null> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        next[key] = typeof item === 'string' && item ? item : null
    }
    return next
}

function positive(value: unknown, fallback: number) {
    const parsed = typeof value === 'number' ? value : Number(value)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function useDuelHeartbeat({
    lobbyId,
    matchId,
    enabled,
}: {
    lobbyId?: string
    matchId?: string
    enabled: boolean
}) {
    const { now, sync } = useServerClock()
    const [seen, setSeen] = useState<Record<string, string | null>>({})
    const [onlineSeconds, setOnlineSeconds] = useState(DEFAULT_ONLINE_SECONDS)
    const [error, setError] = useState<'not_member' | null>(null)
    const [tick, setTick] = useState(0)
    const [visible, setVisible] = useState(true)
    const syncRef = useRef(sync)
    syncRef.current = sync
    const secondsRef = useRef(DEFAULT_HEARTBEAT_SECONDS)
    const unmounted = useRef(false)

    useEffect(() => {
        setSeen({})
        setError(null)
        secondsRef.current = DEFAULT_HEARTBEAT_SECONDS
    }, [lobbyId, matchId])

    useEffect(() => {
        const timer = window.setInterval(() => setTick((value) => value + 1), PRESENCE_TICK_MS)
        const onVisibility = () => setVisible(document.visibilityState === 'visible')
        onVisibility()
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            window.clearInterval(timer)
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [])

    useEffect(() => {
        if (!enabled || (!lobbyId && !matchId)) return
        let stopped = false
        let pending = false
        let timer: number | null = null
        const target = { lobbyId, matchId }

        const clearTimer = () => {
            if (timer == null) return
            window.clearTimeout(timer)
            timer = null
        }

        const schedule = () => {
            if (stopped || timer != null || document.visibilityState !== 'visible') return
            timer = window.setTimeout(() => {
                timer = null
                void beat()
            }, secondsRef.current * 1000)
        }

        const apply = (result: DuelHeartbeat) => {
            if (result.server_now) syncRef.current(result.server_now)
            setOnlineSeconds(positive(result.online_seconds, DEFAULT_ONLINE_SECONDS))
            secondsRef.current = positive(result.heartbeat_seconds, DEFAULT_HEARTBEAT_SECONDS)
            const lobbySeen = normalizeSeen(result.lobby_seen)
            const matchSeen = normalizeSeen(result.match_seen)
            if (lobbySeen || matchSeen) {
                setSeen({ ...(lobbySeen ?? {}), ...(matchSeen ?? {}) })
            }
            setError(null)
        }

        const beat = async () => {
            if (stopped || pending || document.visibilityState !== 'visible') return
            pending = true
            try {
                const result = await duelHeartbeat({ lobbyId, matchId })
                if (stopped) return
                apply(result)
                schedule()
            } catch (err) {
                if (stopped) return
                if (duelErrorCode(err) === 'not_member') {
                    stopped = true
                    clearTimer()
                    setError('not_member')
                    return
                }
                schedule()
            } finally {
                pending = false
            }
        }

        const away = () => {
            clearTimer()
            duelHeartbeatKeepalive({ lobbyId: target.lobbyId, matchId: target.matchId, away: true })
        }

        const onVisibility = () => {
            if (stopped) return
            if (document.visibilityState === 'hidden') {
                clearTimer()
                return
            }
            void beat()
        }

        const onPageHide = () => {
            if (stopped) return
            away()
        }

        const onPageShow = () => {
            if (stopped || document.visibilityState !== 'visible') return
            void beat()
        }

        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('pagehide', onPageHide)
        window.addEventListener('pageshow', onPageShow)
        if (document.visibilityState === 'visible') void beat()

        return () => {
            stopped = true
            clearTimer()
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('pagehide', onPageHide)
            window.removeEventListener('pageshow', onPageShow)
            if (unmounted.current) away()
        }
        // One timer per mounted page. Hidden tabs stop it; pagehide and unmount send away.
    }, [enabled, lobbyId, matchId])

    useEffect(() => {
        unmounted.current = false
        return () => {
            unmounted.current = true
        }
    }, [])

    // `tick` forces a render so callers recompute dots from the server clock.
    const nowMs = now() + tick * 0

    return { seen, onlineSeconds, error, nowMs, visible, sync }
}
