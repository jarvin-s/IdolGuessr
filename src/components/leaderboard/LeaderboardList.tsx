'use client'

import Image from 'next/image'
import type { ReactNode } from 'react'

export type LeaderboardEntry = {
    rank: number
    nickname: string | null
    avatar_url?: string | null
    is_me: boolean
}

export function AccountImage({ src, size }: { src: string; size: 'podium' | 'list' }) {
    return (
        <Image
            src={src}
            alt='Account image'
            width={size === 'podium' ? 64 : 32}
            height={size === 'podium' ? 64 : 32}
            className={`rounded-full object-cover ${size === 'podium' ? 'h-16 w-16' : 'h-8 w-8'}`}
            referrerPolicy='no-referrer'
            unoptimized
        />
    )
}

export function YouBadge({ prominent }: { prominent: boolean }) {
    return (
        <span
            className={
                prominent
                    ? 'rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-950 uppercase'
                    : 'rounded-full border border-gray-300 px-2 py-0.5 text-[10px] font-medium tracking-wide text-gray-500 uppercase dark:border-zinc-600 dark:text-zinc-400'
            }
        >
            You
        </span>
    )
}

export default function LeaderboardList<T extends LeaderboardEntry>({
    rows,
    empty,
    renderRank,
    renderStats,
    statLabel,
    columns = 'grid grid-cols-[minmax(0,1fr)_3.25rem_8.5rem] items-center gap-3',
    footer,
}: {
    rows: T[]
    empty: string
    renderRank?: (row: T) => ReactNode
    renderStats: (row: T) => ReactNode
    statLabel: string
    columns?: string
    footer?: ReactNode
}) {
    return (
        <div className='mt-6'>
            <div
                className={`${columns} px-3 text-xs font-bold tracking-wide text-gray-500 uppercase dark:text-zinc-400`}
            >
                <span>Name</span>
                <span className='text-right'>Rank</span>
                <span className='text-right'>{statLabel}</span>
            </div>
            {rows.length === 0 ? (
                <p className='mt-4 text-sm text-gray-500'>{empty}</p>
            ) : (
                <ol className='mt-2 flex flex-col gap-2'>
                    {rows.map((row) => (
                        <li
                            key={`${row.rank}-${row.nickname}`}
                            className={`${columns} rounded-lg px-3 py-2 text-sm ${
                                row.is_me
                                    ? 'bg-amber-50 dark:bg-zinc-800'
                                    : 'bg-gray-50 dark:bg-zinc-900'
                            }`}
                        >
                            <span className='flex min-w-0 items-center gap-2'>
                                {row.avatar_url ? (
                                    <AccountImage src={row.avatar_url} size='list' />
                                ) : null}
                                <span className='truncate'>{row.nickname}</span>
                                {row.is_me ? <YouBadge prominent={false} /> : null}
                            </span>
                            <span className='flex justify-end tabular-nums'>
                                {renderRank ? renderRank(row) : row.rank}
                            </span>
                            <span className='text-right tabular-nums'>{renderStats(row)}</span>
                        </li>
                    ))}
                </ol>
            )}
            {footer ? (
                <div className='mt-6 rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-zinc-700'>
                    {footer}
                </div>
            ) : null}
        </div>
    )
}
