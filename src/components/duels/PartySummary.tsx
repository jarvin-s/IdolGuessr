'use client'

import { useEffect, useState } from 'react'
import { fetchMyPartyStats } from '@/lib/duels/api'

type PartyStats = {
    wins: number
    losses: number
    games: number
    win_rate: number
}

export default function PartySummary() {
    const [stats, setStats] = useState<PartyStats | null>(null)

    useEffect(() => {
        let cancelled = false
        void fetchMyPartyStats()
            .then((row) => {
                if (!cancelled) setStats(row)
            })
            .catch(() => {
                if (!cancelled) setStats(null)
            })
        return () => {
            cancelled = true
        }
    }, [])

    if (!stats || stats.games <= 0) return null

    const winRate = `${Math.round(stats.win_rate * 100)}%`

    return (
        <section className='mt-8'>
            <h2 className='text-xl font-bold uppercase'>Party</h2>
            <div className='mt-3 rounded-lg border border-gray-200 px-3 py-3 text-sm dark:border-zinc-700'>
                <p className='tabular-nums text-gray-600 dark:text-zinc-300'>
                    {stats.games} games · {stats.wins} wins · {winRate}
                </p>
            </div>
        </section>
    )
}
