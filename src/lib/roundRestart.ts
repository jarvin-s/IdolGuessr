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

// A skip after a win clears last_outcome and leaves current_idol_id null
// while the issued queue is still there. The idol on screen is the cursor
// idol, which focus will not accept. Bind that idol. A lost round stays on
// lostRoundNeedsFreshBind so it can start a fresh queue.
export function issuedQueueNeedsBind(round: ActiveRoundSnapshot | null): boolean {
    if (!round) return false
    return round.currentId == null && round.issuedCount > 0 && round.lastOutcome !== 'lost'
}

export function playAgainBindsNewRound(input: {
    unlimited: boolean
    gameLost: boolean
    awaitingPlayAgain: boolean
}): boolean {
    return input.unlimited && (input.gameLost || input.awaitingPlayAgain)
}
