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
    renderStats,
    footer,
}: {
    rows: T[]
    empty: string
    renderStats: (row: T) => ReactNode
    footer?: ReactNode
}) {
    return (
        <div className='mt-6'>
            {rows.length === 0 ? (
                <p className='text-sm text-gray-500'>{empty}</p>
            ) : (
                <ol className='flex flex-col gap-2'>
                    {rows.map((row) => (
                        <li
                            key={`${row.rank}-${row.nickname}`}
                            className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                                row.is_me
                                    ? 'bg-amber-50 dark:bg-zinc-800'
                                    : 'bg-gray-50 dark:bg-zinc-900'
                            }`}
                        >
                            <span className='flex min-w-0 items-center gap-2'>
                                {row.avatar_url ? (
                                    <AccountImage src={row.avatar_url} size='list' />
                                ) : null}
                                <span className='truncate'>
                                    {row.rank}. {row.nickname}
                                </span>
                                {row.is_me ? <YouBadge prominent={false} /> : null}
                            </span>
                            <span className='shrink-0 tabular-nums'>{renderStats(row)}</span>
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
