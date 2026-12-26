'use client'

import { useEffect, useMemo, useState } from 'react'
import type { MusicGame } from '@/lib/music'

function formatCountdown(ms: number): string {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000))
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    return [hours, minutes, seconds]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')
}

export interface NextDailyCountdownProps {
    game: MusicGame
    endAt: string
    serverNow: string
    onReload?: () => void
}

export default function NextDailyCountdown({
    endAt,
    serverNow,
    onReload,
}: NextDailyCountdownProps) {
    const offset = useMemo(
        () => new Date(serverNow).getTime() - Date.now(),
        [serverNow]
    )
    const endMs = useMemo(() => new Date(endAt).getTime(), [endAt])
    const [now, setNow] = useState(() => Date.now() + offset)

    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now() + offset), 1000)
        return () => window.clearInterval(id)
    }, [offset])

    const remaining = endMs - now

    if (remaining <= 0) {
        return (
            <button
                type='button'
                onClick={() => (onReload ? onReload() : window.location.reload())}
                className='mt-6 w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white dark:bg-white dark:text-black'
            >
                Play the new song
            </button>
        )
    }

    return (
        <div className='mt-6'>
            <p className='text-sm text-gray-500 dark:text-zinc-400'>
                Next song in
            </p>
            <p className='font-mono text-2xl font-bold tabular-nums'>
                {formatCountdown(remaining)}
            </p>
        </div>
    )
}
