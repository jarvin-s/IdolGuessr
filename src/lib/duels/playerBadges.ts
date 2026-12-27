import type { DuelPlayer, PlayerAward } from '@/lib/duels/types'
import { parsePlayerAwards } from '@/lib/playerAwards'

const cache = new Map<string, PlayerAward[]>()

function asAwards(value: unknown): PlayerAward[] {
    return parsePlayerAwards(value)
}

export async function withPlayerBadges<T extends { members?: DuelPlayer[] }>(
    payload: T
): Promise<T> {
    const members = payload.members ?? []
    if (members.length === 0) return payload
    if (members.every((member) => Array.isArray(member.badges))) {
        for (const member of members) cache.set(member.user_id, asAwards(member.badges))
        return payload
    }

    const missing = members
        .filter((member) => !cache.has(member.user_id))
        .map((member) => member.user_id)
    if (missing.length > 0) {
        try {
            const response = await fetch('/api/duels/player-badges', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: missing }),
            })
            const body = (await response.json().catch(() => null)) as {
                badges?: Record<string, unknown>
            } | null
            if (response.ok && body?.badges) {
                for (const [id, awards] of Object.entries(body.badges)) {
                    cache.set(id, asAwards(awards))
                }
            }
        } catch {
            // Keep the lobby usable if badge lookup fails.
        }
    }

    return {
        ...payload,
        members: members.map((member) => ({
            ...member,
            badges: member.badges ?? cache.get(member.user_id) ?? [],
        })),
    }
}
