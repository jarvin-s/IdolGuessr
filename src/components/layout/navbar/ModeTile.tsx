'use client'

import type { ReactNode } from 'react'
import NavButton from './NavButton'

const tileClass =
    'group relative flex w-full items-center gap-3 rounded-2xl px-[14px] py-[13px] text-left text-black transition-[background-color,border-color,transform,scale,rotate] duration-[150ms] ease hover:-translate-y-0.5 dark:text-zinc-100'

const surfaceClass =
    'bg-[#f3f3f3] hover:bg-[#dbdbdb] dark:bg-zinc-800 dark:hover:bg-zinc-700'

export default function ModeTile({
    title,
    subtitle,
    badge,
    badgeTone = 'pink',
    featured = false,
    active = false,
    icon,
    onClick,
    className = '',
}: {
    title: string
    subtitle: string
    badge?: string
    badgeTone?: 'pink' | 'amber'
    featured?: boolean
    active?: boolean
    icon: ReactNode
    onClick: () => void
    className?: string
}) {
    const surface = active
        ? `${surfaceClass} border-2 border-pink-600 dark:border-pink-600`
        : `${surfaceClass} border border-gray-200 dark:border-zinc-700`

    return (
        <NavButton
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`${tileClass} ${surface} ${
                featured
                    ? 'min-[768px]:min-h-[168px] min-[768px]:flex-col min-[768px]:items-start min-[768px]:justify-between'
                    : ''
            } ${className}`}
        >
            <span className='grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-white text-black transition-[transform,scale,rotate] duration-[180ms] group-hover:scale-[1.04] group-hover:-rotate-[4deg] dark:bg-zinc-900 dark:text-zinc-100'>
                {icon}
            </span>
            <span className='min-w-0 flex-1'>
                <span className='flex flex-wrap items-center gap-1.5'>
                    <span
                        className={`leading-tight font-bold ${
                            featured ? 'text-[18px]' : 'text-[15px]'
                        }`}
                    >
                        {title}
                    </span>
                    {badge ? (
                        <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white uppercase ${
                                badgeTone === 'amber'
                                    ? 'bg-amber-500'
                                    : 'bg-pink-600'
                            }`}
                        >
                            {badge}
                        </span>
                    ) : null}
                </span>
                <span className='mt-0.5 block text-xs font-medium text-gray-600 dark:text-zinc-400'>
                    {subtitle}
                </span>
            </span>
            {featured ? (
                <span className='shrink-0 rounded-full bg-pink-600 px-3 py-1 text-sm font-bold text-white group-hover:bg-pink-700'>
                    Play
                </span>
            ) : null}
        </NavButton>
    )
}
