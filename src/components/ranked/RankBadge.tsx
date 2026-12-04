import { getRank } from '@/lib/ranked/ranks'

const COLORS: Record<string, string> = {
    trainee: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100',
    rookie: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
    idol: 'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200',
    ace: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200',
    center: 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-100',
    legend: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-100',
}

const SIZES = {
    sm: 'gap-1 px-1.5 py-0.5 text-[10px]',
    md: 'gap-1.5 px-2 py-1 text-xs',
    lg: 'gap-2 px-2.5 py-1 text-sm',
}

export default function RankBadge({
    rating,
    size = 'md',
}: {
    rating: number
    size?: keyof typeof SIZES
}) {
    const rank = getRank(rating)
    const icon = size === 'lg' ? 'h-4 w-4' : 'h-3 w-3'
    return (
        <span
            className={`inline-flex items-center rounded-full font-bold tracking-wide uppercase ${COLORS[rank.id]} ${SIZES[size]}`}
        >
            <Star className={icon} />
            {rank.label}
        </span>
    )
}

function Star({ className }: { className: string }) {
    return (
        <svg className={className} viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <path d='M12 2.5l2.7 6.4 6.9.6-5.2 4.5 1.6 6.7L12 17.8 5.9 20.7l1.6-6.7L2.4 9.5l6.9-.6L12 2.5z' />
        </svg>
    )
}
