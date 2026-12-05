'use client'

import { useEffect, useRef, useState } from 'react'
import type { GuessFeedItem } from '@/lib/duels/types'

export interface GuessToast {
    id: string
    text: string
}

export function guessCaption(nickname: string, text: string) {
    const prefix = nickname.trim()
    if (prefix && text.toLowerCase().startsWith(prefix.toLowerCase())) {
        return text.slice(prefix.length).trim()
    }
    return text
}

export function useGuessToasts(items: GuessFeedItem[]) {
    const [toasts, setToasts] = useState<Record<string, GuessToast>>({})
    const seen = useRef<Set<string> | null>(null)
    const timers = useRef<Record<string, number>>({})

    useEffect(() => {
        if (seen.current === null) {
            seen.current = new Set(items.map((item) => item.id))
            return
        }
        const fresh = items.filter((item) => !seen.current?.has(item.id))
        if (fresh.length === 0) return
        for (const item of fresh) seen.current.add(item.id)
        setToasts((current) => {
            const next = { ...current }
            for (const item of fresh) next[item.userId] = { id: item.id, text: item.text }
            return next
        })
        for (const item of fresh) {
            window.clearTimeout(timers.current[item.userId])
            timers.current[item.userId] = window.setTimeout(() => {
                setToasts((current) => {
                    if (current[item.userId]?.id !== item.id) return current
                    const next = { ...current }
                    delete next[item.userId]
                    return next
                })
            }, 3000)
        }
    }, [items])

    useEffect(() => {
        const pending = timers.current
        return () => {
            Object.values(pending).forEach((timer) => window.clearTimeout(timer))
        }
    }, [])

    return toasts
}
