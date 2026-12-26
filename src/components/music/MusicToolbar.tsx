'use client'

import type { ReactNode } from 'react'
import type { PlayMode } from '@/lib/music'

export function FilterIcon() {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={2.5}
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
        >
            <path d='M4 5h16l-6 8v5l-4 2v-7L4 5Z' />
        </svg>
    )
}

export interface MusicToolbarProps {
    mode: PlayMode
    onOpenFilter?: () => void
    filterActive?: boolean
    leftAction?: ReactNode
    rightAction?: ReactNode
}

export default function MusicToolbar({
    mode,
    onOpenFilter,
    filterActive = false,
    leftAction,
    rightAction,
}: MusicToolbarProps) {
    return (
        <div className='flex min-w-0 flex-wrap items-center justify-center gap-1.5 md:gap-2'>
            {leftAction}
            {mode === 'infinite' && onOpenFilter && (
                <button
                    type='button'
                    onClick={onOpenFilter}
                    aria-label='Filter groups'
                    className={`inline-flex cursor-pointer items-center justify-center rounded-full p-2 text-[13px] font-bold whitespace-nowrap text-white transition-colors md:px-3 md:py-2 md:text-sm ${
                        filterActive
                            ? 'bg-pink-600 hover:bg-pink-700'
                            : 'bg-zinc-500 hover:bg-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    }`}
                >
                    <FilterIcon />
                </button>
            )}
            {rightAction}
        </div>
    )
}
