import { useId, type ReactNode } from 'react'
import StatGrid, { type StatItem } from '@/components/profile/StatGrid'

export default function ModeCard({
    title,
    icon,
    controls,
    stats,
    streaks,
    note,
    footer,
    status,
}: {
    title: string
    icon: ReactNode
    controls?: ReactNode
    stats: StatItem[]
    streaks?: StatItem[]
    note?: ReactNode
    footer?: ReactNode
    status?: string | null
}) {
    const titleId = useId()

    return (
        <section
            aria-labelledby={titleId}
            className='rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/60'
        >
            <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
                <span
                    aria-hidden='true'
                    className='grid size-8 shrink-0 place-items-center rounded-md bg-white text-gray-800 dark:bg-zinc-800 dark:text-zinc-100'
                >
                    {icon}
                </span>
                <h2
                    id={titleId}
                    className='truncate text-xl font-bold uppercase'
                >
                    {title}
                </h2>
                {controls ? (
                    <div className='flex flex-wrap items-center gap-2'>
                        {controls}
                    </div>
                ) : null}
            </div>
            <div className='mt-3 border-t border-dashed border-gray-300 dark:border-zinc-700' />
            <div className='mt-3'>
                <StatGrid stats={stats} />
            </div>
            {streaks ? (
                <>
                    <div className='mt-3 border-t border-dashed border-gray-300 dark:border-zinc-700' />
                    <div className='mt-3'>
                        <StatGrid stats={streaks} />
                    </div>
                </>
            ) : null}
            {note}
            {status !== undefined ? (
                <p className='mt-3 min-h-4 text-center text-xs text-gray-500 dark:text-zinc-400'>
                    {status ?? '\u00a0'}
                </p>
            ) : null}
            {footer ? <div className='mt-3'>{footer}</div> : null}
        </section>
    )
}
