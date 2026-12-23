import type { PlayerAward } from '@/lib/duels/types'

export default function AwardBadge({
    badge,
    compact = false,
}: {
    badge: PlayerAward
    compact?: boolean
}) {
    return (
        <span
            className={`inline-flex shrink-0 items-center rounded-full font-bold tracking-wide text-white ${
                compact
                    ? 'px-1.5 py-0.5 text-[10px]'
                    : 'px-1.5 py-0.5 text-[10px] sm:px-2 sm:py-0.5 sm:text-sm'
            }`}
            style={{ backgroundColor: badge.color }}
            title={badge.label}
        >
            {badge.label}
        </span>
    )
}
