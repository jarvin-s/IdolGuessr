import type { PlayerAward } from '@/lib/duels/types'

export function parsePlayerAwards(value: unknown): PlayerAward[] {
    if (!Array.isArray(value)) return []
    return value.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const row = item as Record<string, unknown>
        if (typeof row.slug !== 'string' || typeof row.label !== 'string') {
            return []
        }
        return [
            {
                id: typeof row.id === 'string' ? row.id : undefined,
                slug: row.slug,
                label: row.label,
                color: typeof row.color === 'string' ? row.color : '#6d4aff',
            },
        ]
    })
}
