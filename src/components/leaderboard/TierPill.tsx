import { maleoTrials } from '@/components/leaderboard/fonts'
import { getRank } from '@/lib/ranked/ranks'

export default function TierPill({ rating }: { rating: number }) {
    const rank = getRank(rating)
    const accent =
        rank.id === 'legend' || rank.id === 'center'
            ? 'border-pink-600 text-pink-600 dark:border-pink-500 dark:text-pink-400'
            : 'border-zinc-400 text-zinc-500 dark:border-zinc-500 dark:text-zinc-400'
    return (
        <span
            className={`${maleoTrials.className} inline-flex items-center rounded-full border px-[7px] py-px text-[11px] leading-[1.4] tracking-[0.08em] uppercase ${accent}`}
        >
            {rank.label}
        </span>
    )
}
