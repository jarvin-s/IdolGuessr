import type { DuelPlayer } from '@/lib/duels/types'

const cache = new Map<string, boolean>()

export async function withCreatorFlags<T extends { members?: DuelPlayer[]; players?: DuelPlayer[] }>(
    payload: T
): Promise<T> {
    const players = payload.members ?? payload.players ?? []
    if (players.length === 0) return payload
    if (players.every((player) => typeof player.is_creator === 'boolean')) {
        for (const player of players) cache.set(player.user_id, !!player.is_creator)
        return payload
    }

    const missing = players.filter((player) => !cache.has(player.user_id)).map((player) => player.user_id)
    if (missing.length > 0) {
        try {
            const response = await fetch('/api/duels/creator-flags', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: missing }),
            })
            const body = (await response.json().catch(() => null)) as {
                flags?: Record<string, boolean>
            } | null
            if (response.ok && body?.flags) {
                for (const [id, flag] of Object.entries(body.flags)) cache.set(id, !!flag)
            }
        } catch {
            // Keep the match playable if the creator lookup fails.
        }
    }

    const marked = players.map((player) => ({
        ...player,
        is_creator: player.is_creator ?? cache.get(player.user_id) ?? false,
    }))
    if (payload.members) return { ...payload, members: marked }
    return { ...payload, players: marked }
}
