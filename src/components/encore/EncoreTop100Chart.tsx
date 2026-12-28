'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import GameHeader from '@/components/game/GameHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import { maleoTrials } from '@/components/leaderboard/fonts'
import { getEncorePopularChart } from '@/lib/encorePopular'
import {
    encorePopularArtistLabel,
    filterEncorePopularChart,
    type EncorePopularChartItem,
} from '@/lib/encorePopularChart'

export default function EncoreTop100Chart() {
    const router = useRouter()
    const [items, setItems] = useState<EncorePopularChartItem[]>([])
    const [query, setQuery] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let cancelled = false
        getEncorePopularChart()
            .then((rows) => {
                if (cancelled) return
                setItems(rows)
                setError('')
            })
            .catch(() => {
                if (cancelled) return
                setError('Could not load the Top 100 list.')
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => {
            cancelled = true
        }
    }, [])

    const visible = useMemo(
        () => filterEncorePopularChart(items, query),
        [items, query]
    )

    return (
        <div className='min-h-screen bg-white dark:bg-zinc-950'>
            <div className='mx-auto w-full max-w-lg'>
                <GameHeader
                    timer=''
                    gameMode='encore'
                    onGameModeChange={() => {}}
                    showModeToggle={false}
                    onLogoClick={() => router.push('/')}
                />
            </div>
            <main className='mx-auto w-full max-w-lg px-4 pb-10'>
                <h1
                    className={`${maleoTrials.className} text-[40px] leading-[0.9] tracking-[0.04em] uppercase sm:text-[52px]`}
                >
                    Top 100 popular
                </h1>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    The current most popular K-pop songs, ranked 1 to 100.
                </p>
                <label className='mt-6 block'>
                    <span className='sr-only'>Search the Top 100</span>
                    <input
                        type='search'
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder='Search title or artist'
                        className='w-full rounded-md border-2 border-gray-200 bg-white px-3 py-2 text-base outline-none transition-colors focus:border-pink-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-pink-500'
                    />
                </label>
                {loading ? (
                    <p className='mt-8 text-center text-sm text-gray-500 dark:text-zinc-400'>
                        Loading the chart…
                    </p>
                ) : error ? (
                    <p className='mt-8 text-center text-sm text-red-600'>{error}</p>
                ) : visible.length === 0 ? (
                    <p className='mt-8 text-center text-sm text-gray-500 dark:text-zinc-400'>
                        {items.length === 0
                            ? 'The Top 100 list is empty right now.'
                            : 'No songs match that search.'}
                    </p>
                ) : (
                    <ol className='mt-6 divide-y divide-gray-100 dark:divide-zinc-800'>
                        {visible.map((item) => (
                            <li
                                key={item.id}
                                className='flex items-center gap-3 py-3'
                            >
                                <span className='w-8 shrink-0 text-right text-sm font-semibold text-gray-400 dark:text-zinc-500'>
                                    {item.rank}
                                </span>
                                {item.artwork_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={item.artwork_url}
                                        alt=''
                                        className='h-12 w-12 shrink-0 rounded-md object-cover'
                                    />
                                ) : (
                                    <span className='h-12 w-12 shrink-0 rounded-md bg-gray-100 dark:bg-zinc-800' />
                                )}
                                <span className='min-w-0'>
                                    <span className='block truncate font-semibold text-gray-900 dark:text-zinc-100'>
                                        {item.title}
                                    </span>
                                    <span className='block truncate text-sm text-gray-500 dark:text-zinc-400'>
                                        {encorePopularArtistLabel(item)}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>
                )}
                <SiteFooter className='mt-10 border-t border-gray-200 pt-6 dark:border-zinc-800' />
            </main>
        </div>
    )
}
