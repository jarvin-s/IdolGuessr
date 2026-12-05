export const RANK_TIERS = [
    { id: 'trainee', label: 'Trainee', min: 0 },
    { id: 'rookie', label: 'Rookie', min: 900 },
    { id: 'idol', label: 'Idol', min: 1100 },
    { id: 'ace', label: 'Ace', min: 1300 },
    { id: 'center', label: 'Center', min: 1500 },
    { id: 'legend', label: 'Legend', min: 1700 },
] as const

export type RankTier = (typeof RANK_TIERS)[number]

export function getRank(rating: number): RankTier {
    for (let i = RANK_TIERS.length - 1; i > 0; i--) {
        if (rating >= RANK_TIERS[i].min) return RANK_TIERS[i]
    }
    return RANK_TIERS[0]
}
