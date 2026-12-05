export const GUESS_BATCH_MS = 1000

export interface ParsedGuess {
    userId: string
    roundNo: number
    correct: boolean
    attempt: number
    done: boolean | null
    seconds: number | null
    deadline: string | null
}

export interface BatchedGuess {
    c: boolean
    n: number
    t: number
}

export type GuessBroadcast =
    | { u: string; r: number; c: boolean; n: number }
    | { u: string; r: number; g: BatchedGuess[] }

export interface GuessOutbox {
    userId: string
    round: number
    items: BatchedGuess[]
    armed: boolean
}

interface PushInput {
    party: boolean
    userId: string
    round: number
    correct: boolean
    attempt: number
    at: number
}

function numberOf(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
        return Number(value)
    }
    return null
}

function booleanOf(value: unknown): boolean | null {
    return typeof value === 'boolean' ? value : null
}

function batchPayload(box: GuessOutbox): GuessBroadcast {
    return { u: box.userId, r: box.round, g: box.items.slice() }
}

export function createGuessOutbox(): GuessOutbox {
    return { userId: '', round: 0, items: [], armed: false }
}

export function pushGuess(box: GuessOutbox, input: PushInput): { payloads: GuessBroadcast[]; armTimer: boolean } {
    const payloads: GuessBroadcast[] = []
    if (box.items.length > 0 && box.round !== input.round) {
        payloads.push(batchPayload(box))
        box.items = []
        box.armed = false
    }
    box.userId = input.userId
    box.round = input.round

    if (!input.party) {
        payloads.push({ u: input.userId, r: input.round, c: input.correct, n: input.attempt })
        return { payloads, armTimer: false }
    }

    box.items.push({ c: input.correct, n: input.attempt, t: input.at })
    if (input.correct) {
        payloads.push(batchPayload(box))
        box.items = []
        box.armed = false
        return { payloads, armTimer: false }
    }
    if (!box.armed) {
        box.armed = true
        return { payloads, armTimer: true }
    }
    return { payloads, armTimer: false }
}

export function flushGuessOutbox(box: GuessOutbox): GuessBroadcast | null {
    box.armed = false
    if (!box.userId || box.items.length === 0) return null
    const payload = batchPayload(box)
    box.items = []
    return payload
}

function parsed(input: {
    userId: string
    roundNo: number
    correct: boolean
    attempt: number
    done?: boolean | null
    seconds?: number | null
    deadline?: string | null
}): ParsedGuess {
    return {
        userId: input.userId,
        roundNo: input.roundNo,
        correct: input.correct,
        attempt: input.attempt,
        done: input.done ?? null,
        seconds: input.seconds ?? null,
        deadline: input.deadline ?? null,
    }
}

export function parsePlayerGuessed(data: Record<string, unknown>): ParsedGuess[] {
    if (Array.isArray(data.g)) {
        const userId = typeof data.u === 'string' ? data.u : ''
        const roundNo = numberOf(data.r)
        if (!userId || roundNo == null) return []
        const guesses: ParsedGuess[] = []
        for (const entry of data.g) {
            if (!entry || typeof entry !== 'object') continue
            const row = entry as Record<string, unknown>
            const correct = booleanOf(row.c)
            const attempt = numberOf(row.n)
            if (correct == null || attempt == null || attempt < 1) continue
            guesses.push(parsed({ userId, roundNo, correct, attempt }))
        }
        return guesses
    }

    const compactUser = typeof data.u === 'string' ? data.u : ''
    const compactRound = numberOf(data.r)
    const compactCorrect = booleanOf(data.c)
    const compactAttempt = numberOf(data.n)
    if (compactUser && compactRound != null && compactCorrect != null && compactAttempt != null && compactAttempt >= 1) {
        return [parsed({ userId: compactUser, roundNo: compactRound, correct: compactCorrect, attempt: compactAttempt })]
    }

    const userId = typeof data.user_id === 'string' ? data.user_id : ''
    const roundNo = numberOf(data.round_no)
    const correct = booleanOf(data.correct)
    const attempt = numberOf(data.guess_count)
    if (!userId || roundNo == null || correct == null || attempt == null || attempt < 1) return []
    return [
        parsed({
            userId,
            roundNo,
            correct,
            attempt,
            done: booleanOf(data.done),
            seconds: numberOf(data.seconds),
            deadline: typeof data.deadline === 'string' && data.deadline ? data.deadline : null,
        }),
    ]
}

const sentByRound = new Map<number, { messages: number; guesses: number }>()

export function recordGuessSend(round: number, guessesInMessage: number, players: number) {
    const row = sentByRound.get(round) ?? { messages: 0, guesses: 0 }
    row.messages += 1
    row.guesses += guessesInMessage
    sentByRound.set(round, row)
    const audience = Math.max(players, 1)
    const legacyDeliveries = row.guesses * audience
    const deliveries = row.messages * Math.max(audience - 1, 0)
    const fewer =
        legacyDeliveries === 0 ? 0 : Math.round((1 - deliveries / legacyDeliveries) * 100)
    console.info(
        `[player_guessed] round ${round}: sent ${row.messages} for ${row.guesses} guesses, ${deliveries} deliveries vs ${legacyDeliveries} legacy (${fewer}% fewer)`
    )
}
