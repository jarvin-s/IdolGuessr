'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureBrowserSession } from '@/lib/supabase'
import { joinOverviewRefresh, refreshOverview } from '@/lib/player'
import { subscribeTabVisible } from '@/utils/tabVisible'

export type SavedGameBootStatus = 'loading' | 'ready' | 'error'

async function requireSession() {
    const session = await ensureBrowserSession()
    if (!session) throw new Error('Could not start a session')
}

export function useSavedGameBoot(onVisibleRefresh?: () => void | Promise<void>) {
    const [status, setStatus] = useState<SavedGameBootStatus>('loading')
    const refreshRef = useRef(onVisibleRefresh)
    const statusRef = useRef(status)
    refreshRef.current = onVisibleRefresh
    statusRef.current = status

    const boot = useCallback(async () => {
        setStatus('loading')
        try {
            await requireSession()
            await joinOverviewRefresh()
            setStatus('ready')
        } catch {
            setStatus('error')
        }
    }, [])

    useEffect(() => {
        void boot()
    }, [boot])

    useEffect(() => {
        let refreshing = false
        return subscribeTabVisible(() => {
            if (statusRef.current !== 'ready' || refreshing) return
            refreshing = true
            void (async () => {
                try {
                    await requireSession()
                    await refreshOverview()
                    await refreshRef.current?.()
                } catch {
                    // Keep the current screen if a background refresh fails.
                } finally {
                    refreshing = false
                }
            })()
        })
    }, [])

    return { status, retry: boot }
}
