'use client'

import { useEffect, useState } from 'react'
import RatingDisplay from '@/components/ranked/RatingDisplay'
import { formatWinRate } from '@/lib/ranked/format'
import { getRanked, subscribePlayer } from '@/lib/player'
import type { RankedStats } from '@/lib/ranked/types'

export default function RankedSummary() {
    const [ranked, setRanked] = useState<RankedStats | null>(null)

    useEffect(() => {
        const sync = () => setRanked(getRanked())
        sync()
        return subscribePlayer(sync)
    }, [])

    if (!ranked) return null

    return (
        <section className='mt-8'>
            <h2 className='text-xl font-bold uppercase'>Ranked</h2>
            <div className='mt-3 rounded-lg border border-gray-200 px-3 py-3 text-sm dark:border-zinc-700'>
                <RatingDisplay rating={ranked.rating} gamesPlayed={ranked.games_played} />
                <p className='mt-2 tabular-nums text-gray-600 dark:text-zinc-300'>
                    {ranked.wins}-{ranked.losses} · {formatWinRate(ranked.wins, ranked.losses)}
                </p>
            </div>
        </section>
    )
}
