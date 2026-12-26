import { parseClassicFeedbackList } from '@/lib/classic'
import { readBrowserSession } from '@/lib/browserSession'
import { withCreatorFlags } from '@/lib/duels/creatorFlags'
import { withPlayerBadges } from '@/lib/duels/playerBadges'
import { supabase } from '@/lib/supabase'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'
import type {
    DuelConfig,
    DuelGuessResult,
    DuelHeartbeat,
    DuelLeaderboardMe,
    DuelLeaderboardRow,
    DuelLobby,
    DuelStartResult,
    DuelState,
} from '@/lib/duels/types'

let cachedAccessToken: string | null = null

function rememberAccessToken(token: string | null | undefined) {
    if (token) cachedAccessToken = token
}

if (typeof window !== 'undefined') {
    void supabase.auth.getSession().then(({ data }) => {
        rememberAccessToken(data.session?.access_token)
    })
    supabase.auth.onAuthStateChange((_event, session) => {
        rememberAccessToken(session?.access_token)
    })
}

function currentAccessToken() {
    if (cachedAccessToken) return cachedAccessToken
    const saved = readBrowserSession()?.access_token ?? null
    if (saved) cachedAccessToken = saved
    return saved
}

export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await supabase.rpc(fn, args)
    if (error) throw error
    return data as T
}

export async function createDuelLobby(config: DuelConfig) {
    return withPlayerBadges(await withCreatorFlags(await rpc<DuelLobby>('create_duel_lobby', { p_config: config })))
}

export async function joinDuelLobby(code: string, nickname = '') {
    const response = await fetch('/api/party/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, nickname }),
    })
    const body = (await response.json().catch(() => null)) as {
        error?: string
        lobby?: DuelLobby
    } | null
    if (!response.ok || !body?.lobby) {
        throw new Error(body?.error ?? 'join_failed')
    }
    return withPlayerBadges(await withCreatorFlags(body.lobby))
}

export async function leaveDuelLobby(lobbyId: string) {
    return withPlayerBadges(await withCreatorFlags(await rpc<DuelLobby>('leave_duel_lobby', { p_lobby: lobbyId })))
}

export async function updateDuelLobby(lobbyId: string, config: DuelConfig) {
    return withPlayerBadges(
        await withCreatorFlags(
            await rpc<DuelLobby>('update_duel_lobby', {
                p_lobby: lobbyId,
                p_config: config,
            })
        )
    )
}

export async function setDuelTeam(lobbyId: string, userId: string, team: 1 | 2) {
    return withPlayerBadges(
        await withCreatorFlags(
            await rpc<DuelLobby>('set_duel_team', {
                p_lobby: lobbyId,
                p_user: userId,
                p_team: team,
            })
        )
    )
}

export async function kickDuelMember(lobbyId: string, userId: string) {
    return withPlayerBadges(
        await withCreatorFlags(
            await rpc<DuelLobby>('kick_duel_member', { p_lobby: lobbyId, p_user: userId })
        )
    )
}

export function startDuelLobby(lobbyId: string) {
    return rpc<DuelStartResult>('start_duel_lobby', { p_lobby: lobbyId })
}

export function duelHeartbeat(args: { lobbyId?: string; matchId?: string; away?: boolean }) {
    return rpc<DuelHeartbeat>('duel_heartbeat', {
        p_lobby: args.lobbyId ?? null,
        p_match: args.matchId ?? null,
        p_away: !!args.away,
    })
}

// pagehide cannot wait on getSession, and sendBeacon cannot set Authorization.
export function duelHeartbeatKeepalive(args: { lobbyId?: string; matchId?: string; away?: boolean }) {
    const token = currentAccessToken()
    if (!token || (!args.lobbyId && !args.matchId)) return
    void fetch(`${supabaseUrl()}/rest/v1/rpc/duel_heartbeat`, {
        method: 'POST',
        keepalive: true,
        headers: {
            apikey: supabaseAnonKey(),
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            p_lobby: args.lobbyId ?? null,
            p_match: args.matchId ?? null,
            p_away: true,
        }),
    }).catch(() => undefined)
}

export async function getDuelLobby(code: string) {
    return withPlayerBadges(await withCreatorFlags(await rpc<DuelLobby>('get_duel_lobby', { p_code: code })))
}

export function joinDuelQueue(config: DuelConfig) {
    return rpc<{ status: 'queued' | 'matched'; match_id?: string }>('join_duel_queue', {
        p_config: config,
    })
}

export function duelQueueHeartbeat() {
    return rpc<{ queued: boolean }>('duel_queue_heartbeat')
}

export function leaveDuelQueue() {
    return rpc<{ queued: boolean }>('leave_duel_queue')
}

export function getDuelQueueCounts() {
    return rpc<{ unranked: number; ranked: number }>('duel_queue_counts')
}

export async function getDuelState(matchId: string) {
    return withCreatorFlags(await rpc<DuelState>('get_duel_state', { p_match: matchId }))
}

export function submitDuelGuess(matchId: string, roundNo: number, guess: string) {
    return rpc<DuelGuessResult>('submit_duel_guess', {
        p_match: matchId,
        p_round: roundNo,
        p_guess: guess,
    })
}

export async function submitDuelClassicGuess(matchId: string, roundNo: number, guessId: number) {
    const result = await rpc<DuelGuessResult>('submit_duel_classic_guess', {
        p_match: matchId,
        p_round: roundNo,
        p_guess_id: guessId,
    })
    const [feedback] = parseClassicFeedbackList(result.feedback == null ? [] : [result.feedback])
    return { ...result, feedback }
}

export function submitDuelEncoreGuess(matchId: string, roundNo: number, guessId: number | null) {
    return rpc<DuelGuessResult>('submit_duel_encore_guess', {
        p_match: matchId,
        p_round: roundNo,
        p_guess_id: guessId,
    })
}

export function resolveDuelRound(matchId: string, roundNo: number) {
    return rpc<DuelState>('resolve_duel_round', { p_match: matchId, p_round: roundNo })
}

export function forfeitDuel(matchId: string) {
    return rpc<DuelState>('forfeit_duel', { p_match: matchId })
}

export function markDuelReady(matchId: string) {
    return rpc<DuelState>('mark_duel_ready', { p_match: matchId })
}

export function fetchDuelLeaderboard(limit = 50, minMatches = 10) {
    return rpc<{ rows: DuelLeaderboardRow[]; me: DuelLeaderboardMe | null }>(
        'get_duel_leaderboard',
        { p_limit: limit, p_min_matches: minMatches }
    )
}

export function fetchPartyLeaderboard(limit = 50, minMatches = 10) {
    return rpc<{ rows: DuelLeaderboardRow[]; me: DuelLeaderboardMe | null }>(
        'get_party_leaderboard',
        { p_limit: limit, p_min_matches: minMatches }
    )
}

export function fetchMyPartyStats() {
    return rpc<{ wins: number; losses: number; games: number; win_rate: number } | null>(
        'get_my_party_stats'
    )
}
