import type { ReactNode } from 'react'

export interface StatItem {
    id: string
    value: string
    label: ReactNode
}

export default function StatGrid({ stats }: { stats: StatItem[] }) {
    const columns =
        stats.length <= 1
            ? 'grid-cols-1'
            : stats.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'

    return (
        <div className={`grid ${columns} gap-2 text-center`}>
            {stats.map((stat) => (
                <div key={stat.id} className='min-w-0'>
                    <div className='truncate text-2xl font-bold tabular-nums'>
                        {stat.value}
                    </div>
                    <div className='mt-1 text-xs text-gray-500 dark:text-zinc-400'>
                        {stat.label}
                    </div>
                </div>
            ))}
        </div>
    )
}
