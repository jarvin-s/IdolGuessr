// Rules for restarting a visual-infinite or Hangul round after a loss.
//
// focus_issued_idol only accepts the current idol or the next issued id.
// After a loss, release_round clears the current idol. A new round has to
// be started with bind so the first idol is current. Accepting the cursor
// id while nothing is current would let a player walk the queue for free.

export interface ActiveRoundSnapshot {
    lastOutcome: string | null
    currentId: number | null
    issuedCount: number
}

export function issuedIdolAllowed(
    currentId: number | null,
    queueIds: number[],
    index: number,
    requestedId: number,
): boolean {
    if (queueIds.length === 0 || !queueIds.includes(requestedId)) return true
    return requestedId === currentId || requestedId === queueIds[index + 1]
}

export function lostRoundNeedsFreshBind(round: ActiveRoundSnapshot | null): boolean {
    if (!round) return true
    if (round.lastOutcome === 'lost') return true
    return round.currentId == null && round.issuedCount === 0
}

export function playAgainBindsNewRound(input: {
    unlimited: boolean
    gameLost: boolean
    awaitingPlayAgain: boolean
}): boolean {
    return input.unlimited && (input.gameLost || input.awaitingPlayAgain)
}
