'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureBrowserSession } from '@/lib/supabase'
import { refreshOverview } from '@/lib/player'

export type SavedGameBootStatus = 'loading' | 'ready' | 'error'

export async function refreshSavedGame() {
    const session = await ensureBrowserSession()
    if (!session) throw new Error('Could not start a session')
    await refreshOverview()
}

export function useSavedGameBoot(onVisibleRefresh?: () => void | Promise<void>) {
    const [status, setStatus] = useState<SavedGameBootStatus>('loading')
    const refreshRef = useRef(onVisibleRefresh)
    refreshRef.current = onVisibleRefresh

    const boot = useCallback(async () => {
        setStatus('loading')
        try {
            await refreshSavedGame()
            setStatus('ready')
        } catch {
            setStatus('error')
        }
    }, [])

    useEffect(() => {
        void boot()
    }, [boot])

    useEffect(() => {
        let timer: number | null = null
        const reload = () => {
            if (document.visibilityState !== 'visible') return
            if (timer != null) window.clearTimeout(timer)
            timer = window.setTimeout(() => {
                void (async () => {
                    try {
                        await refreshSavedGame()
                        await refreshRef.current?.()
                    } catch {
                        // Keep the current screen if a background refresh fails.
                    }
                })()
            }, 150)
        }
        document.addEventListener('visibilitychange', reload)
        window.addEventListener('pageshow', reload)
        return () => {
            if (timer != null) window.clearTimeout(timer)
            document.removeEventListener('visibilitychange', reload)
            window.removeEventListener('pageshow', reload)
        }
    }, [])

    return { status, retry: boot }
}
