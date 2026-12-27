import AwardBadge from '@/components/duels/AwardBadge'
import type { PlayerAward } from '@/lib/duels/types'

export default function AwardList({
    badges,
    limit,
    compact = false,
    className = '',
}: {
    badges: PlayerAward[]
    limit?: number
    compact?: boolean
    className?: string
}) {
    if (badges.length === 0) return null
    const visible = limit != null ? badges.slice(0, limit) : badges
    const hidden = limit != null ? badges.slice(limit) : []
    return (
        <span
            className={`flex min-w-0 flex-wrap items-center gap-1 ${className}`}
            title={
                hidden.length > 0
                    ? badges.map((badge) => badge.label).join(', ')
                    : undefined
            }
        >
            {visible.map((badge) => (
                <AwardBadge
                    key={badge.slug}
                    badge={badge}
                    compact={compact}
                />
            ))}
            {hidden.length > 0 ? (
                <span className='text-[10px] font-bold text-zinc-500'>
                    +{hidden.length}
                </span>
            ) : null}
        </span>
    )
}
