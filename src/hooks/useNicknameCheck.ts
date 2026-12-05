'use client'

import { useEffect, useState } from 'react'

export function useNicknameCheck(nickname: string) {
    const [armed, setArmed] = useState(false)
    const [blocked, setBlocked] = useState(false)
    const [checking, setChecking] = useState(false)

    useEffect(() => {
        if (!armed) return
        let cancelled = false
        setChecking(true)
        const handle = window.setTimeout(() => {
            void import('@/lib/nickname/matcher')
                .then(({ nicknameBlocked }) => {
                    if (cancelled) return
                    setBlocked(nicknameBlocked(nickname))
                    setChecking(false)
                })
                .catch(() => {
                    if (cancelled) return
                    setChecking(false)
                })
        }, 250)
        return () => {
            cancelled = true
            window.clearTimeout(handle)
        }
    }, [armed, nickname])

    return {
        blocked,
        checking,
        arm: () => setArmed(true),
    }
}
