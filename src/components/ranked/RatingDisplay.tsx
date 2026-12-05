'use client'

import BetaTag from '@/components/ui/BetaTag'
import RankBadge from '@/components/ranked/RankBadge'
import { placementLabel } from '@/lib/ranked/format'

export default function RatingDisplay({
    rating,
    gamesPlayed,
    size = 'md',
}: {
    rating: number | null
    gamesPlayed: number
    size?: 'sm' | 'md' | 'lg'
}) {
    if (rating == null) {
        return (
            <span className='inline-flex items-center gap-2'>
                <span className='font-semibold'>{placementLabel(gamesPlayed)}</span>
                <BetaTag />
            </span>
        )
    }
    return (
        <span className='inline-flex items-center gap-2'>
            <RankBadge rating={rating} size={size} />
            <span className='font-bold proportional-nums'>{rating}</span>
            <BetaTag />
        </span>
    )
}
