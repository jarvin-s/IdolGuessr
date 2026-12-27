import type { ClassicFeedback } from '@/lib/classic'
import type { EncoreGuessEntry } from '@/lib/encore'
import type { ImageMode } from '@/utils/difficulty'

export type DuelGameMode = 'visual' | 'classic' | 'unshuffled' | 'encore'
export type DuelGroup = 'boy-group' | 'girl-group' | 'both'
export type DuelEncorePool = 'all' | 'popular'

export type DuelRoundSeconds = 0 | 20 | 30 | 45 | 60
export type DuelPressureSeconds = 15 | 30 | 45 | 60
export type DuelMaxGuesses = 4 | 5 | 6 | 8 | 10

export interface DuelConfig {
    game_mode: DuelGameMode
    image_mode: ImageMode
    group: DuelGroup
    gens: number[]
    groups: string[]
    encore_groups: string[]
    encore_pool: DuelEncorePool
    max_players: number
    round_seconds: DuelRoundSeconds
    pressure_seconds: DuelPressureSeconds
    max_guesses: DuelMaxGuesses
    ranked?: boolean
}

export interface DuelPublicEncore {
    preview_url: string
    clip_start_ms: number
    title?: string
    artist?: string
    artwork_url?: string | null
    track_view_url?: string | null
}

export interface PlayerAward {
    id?: string
    slug: string
    label: string
    color: string
}

export interface DuelPlayer {
    user_id: string
    team: 1 | 2
    nickname: string
    avatar_url: string | null
    is_creator?: boolean
    badges?: PlayerAward[]
    left: boolean
    ready?: boolean
    online?: boolean | null
    last_seen_at?: string | null
    has_public_profile?: boolean
}

export interface DuelLobby {
    id: string
    code: string
    host_id: string
    config: DuelConfig
    status: 'open' | 'in_match' | 'closed'
    match_id: string | null
    members: DuelPlayer[]
    server_now?: string
    online_seconds?: number
    heartbeat_seconds?: number
}

export interface DuelHeartbeat {
    server_now: string
    online_seconds: number
    heartbeat_seconds: number
    lobby_seen: Record<string, string | null> | null
    match_seen: Record<string, string | null> | null
}

export interface DuelStartResult {
    match_id: string
    players?: string[]
}

export interface DuelPublicIdol {
    id: number
    group_type: string
    img_bucket: string
    group_category: string
    base64_group: string
    gen: number | null
    zoom_x: number | null
    zoom_y: number | null
}

export interface DuelRoundPublic {
    round_no: number
    starts_at: string
    deadline: string
    multiplier: number
    idol: DuelPublicIdol | null
    encore?: DuelPublicEncore | null
    my_guesses: string[]
    my_feedback?: Array<ClassicFeedback | EncoreGuessEntry>
    my_done: boolean
    max_guesses: number | null
    players_done: string[]
    correct_players: string[]
}

export interface DuelRoundResult {
    round_no: number
    answer: string
    team_scores: [number, number]
    player_scores: Record<string, number>
    damage: number
    damaged_team: 1 | 2 | null
    team_hp: [number, number]
    multiplier: number
    idol: DuelPublicIdol | null
    encore?: DuelPublicEncore | null
}

export interface DuelPlayerStats {
    correct: number
    avg_seconds: number | null
}

export interface DuelState {
    match_id: string
    status: 'active' | 'finished' | 'abandoned'
    config: DuelConfig
    my_team: 1 | 2
    players: DuelPlayer[]
    team_hp: [number, number]
    current_round: DuelRoundPublic | null
    last_result: DuelRoundResult | null
    winner_team: 1 | 2 | null
    server_now: string
    online_seconds?: number
    player_stats?: Record<string, DuelPlayerStats> | null
}

export interface DuelGuessResult {
    correct: boolean
    done: boolean
    guesses_left: number | null
    score: number
    deadline: string
    feedback?: ClassicFeedback | EncoreGuessEntry
    resolved_state: DuelState | null
}

export interface DuelLeaderboardRow {
    rank: number
    user_id?: string | null
    nickname: string
    avatar_url: string | null
    badges?: PlayerAward[]
    wins: number
    losses: number
    matches: number
    win_rate: number
    is_me: boolean
}

export interface DuelLeaderboardMe {
    rank: number | null
    nickname: string | null
    avatar_url: string | null
    wins: number
    losses: number
    matches: number
    win_rate: number
    is_me: boolean
    eligible: boolean
    matches_needed: number
}

export type DuelMatchEvent =
    | {
          type: 'player_guessed'
          user_id: string
          round_no: number
          correct: boolean
          done: boolean | null
          guess_count: number
          seconds: number | null
          deadline: string | null
      }
    | {
          type: 'round_resolved'
          result: DuelRoundResult
          next_round: DuelRoundPublic | null
          server_now: string
      }
    | {
          type: 'match_finished'
          winner_team: 1 | 2
          team_hp: [number, number]
          server_now: string
          ranked?: Record<
              string,
              { delta: number; games_played: number; rating: number | null }
          > | null
      }
    | { type: 'player_left'; user_id: string }
    | { type: 'player_joined'; user_id?: string; server_now?: string }
    | { type: 'player_ready'; user_id: string; server_now?: string }
    | {
          type: 'match_ready'
          round_no: number
          starts_at: string
          deadline: string
          server_now?: string
      }

export interface GuessFeedItem {
    id: string
    userId: string
    text: string
}
