'use client'

export interface GuessDistributionProps {
    counts: Record<number, number> | Record<string, number>
    labels: readonly string[]
    wins: number
    highlightIndex?: number | null
    heading?: string
}

export default function GuessDistribution({
    counts,
    labels,
    wins,
    highlightIndex = null,
    heading = 'Guess distribution',
}: GuessDistributionProps) {
    const entries = labels.map((label, idx) => {
        const key = idx + 1
        const raw =
            (counts as Record<number, number>)[key] ??
            (counts as Record<string, number>)[String(key)] ??
            0
        return { label, key, count: Number(raw) || 0 }
    })

    const maxCount = Math.max(...entries.map((e) => e.count), 1)

    return (
        <div>
            {heading ? (
                <h3 className='mb-3 text-left text-sm font-semibold text-gray-900 uppercase dark:text-zinc-100'>
                    {heading}
                </h3>
            ) : null}
            <div className='space-y-2'>
                {entries.map(({ label, key, count }) => {
                    const base = wins > 0 ? wins : maxCount
                    const percentage = base > 0 ? (count / base) * 100 : 0
                    const highlighted = highlightIndex === key
                    return (
                        <div key={label} className='flex items-center'>
                            <div className='w-9 shrink-0 text-left text-xs font-medium text-black tabular-nums dark:text-zinc-100'>
                                {label}
                            </div>
                            <div className='relative mx-2 h-6 flex-1 rounded-full bg-gray-200 dark:bg-zinc-800'>
                                <div
                                    className={`flex h-6 items-center justify-end rounded-full pr-2 transition-all ${
                                        highlighted
                                            ? 'bg-pink-500'
                                            : 'bg-green-400'
                                    }`}
                                    style={{
                                        width: `${Math.min(Math.max(percentage, 8), 100)}%`,
                                    }}
                                >
                                    {count > 0 && (
                                        <span className='text-xs font-bold text-white'>
                                            {count}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
