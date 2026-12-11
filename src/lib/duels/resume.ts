import { getDuelLobby } from '@/lib/duels/api'
import { duelErrorCode } from '@/lib/duels/errors'
import type { DuelLobby } from '@/lib/duels/types'

export function duelRematchKey(matchId: string) {
    return `idol-guessr-duel-rematch:${matchId}`
}

export function inProgressMatchId(lobby: DuelLobby | null | undefined) {
    if (!lobby || lobby.status !== 'in_match' || !lobby.match_id) return ''
    return lobby.match_id
}

export async function recoverableMatchId(code: string, error: unknown) {
    const reason = duelErrorCode(error)
    if (reason !== 'lobby_not_found' && reason !== 'match_in_progress') return ''
    try {
        return inProgressMatchId(await getDuelLobby(code))
    } catch {
        return ''
    }
}

export function openDuelMatch(
    router: { push: (href: string) => void; replace?: (href: string) => void },
    matchId: string,
    lobbyCode: string
) {
    try {
        window.sessionStorage.setItem(duelRematchKey(matchId), lobbyCode)
    } catch {
        // sessionStorage can throw in private mode; the match still opens
    }
    const href = `/duels/match/${matchId}`
    if (router.replace) router.replace(href)
    else router.push(href)
}
