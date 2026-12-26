const MESSAGES: Record<string, string> = {
    not_authenticated: 'Still signing you in. Try again in a moment.',
    not_host: 'Only the host can do that.',
    swap_cooldown: 'You can swap teams again in a few seconds.',
    lobby_full: 'That lobby is full.',
    lobby_over_capacity: 'That cap is below the number of people already in the lobby.',
    lobby_not_found: 'No open lobby uses that code.',
    match_in_progress: 'A match is already in progress.',
    wrong_team_sizes: "Each team needs at least one player who's here.",
    not_member: 'You are not in this duel.',
    round_not_active: 'That round is not open for guesses.',
    already_done: 'You are done with this round.',
    no_guesses_left: 'No guesses left this round.',
    already_guessed: 'You already guessed that.',
    unknown_idol: 'That idol is not in this round.',
    unknown_track: 'That song is not in this round.',
    idol_outside_filter: 'That idol is outside the generation filter.',
    no_idol: 'This round has no Classic idol.',
    match_over: 'This duel is already over.',
    invalid_config: 'Those duel settings are not valid.',
    not_enough_idols: 'Not enough idols match those filters.',
    not_enough_songs: 'Not enough songs match those filters.',
    ranked_requires_account: 'Sign in and choose a nickname to play ranked.',
    nickname_required: 'Choose a nickname.',
    invalid_nickname: 'Use 3-20 letters, numbers, or underscores.',
    nickname_blocked: "That nickname isn't allowed.",
    nickname_taken: 'Someone in this lobby already has that nickname.',
}

const CODES = Object.keys(MESSAGES)

function errorText(error: unknown): string {
    if (error instanceof Error) {
        const extra = error as Error & { details?: string; hint?: string; code?: string }
        return [extra.message, extra.details, extra.hint, extra.code].filter(Boolean).join(' ')
    }
    return String(error ?? '')
}

export function duelErrorCode(error: unknown): string {
    const message = errorText(error)
    return CODES.find((code) => message.includes(code)) ?? ''
}

export function duelErrorMessage(error: unknown): string {
    const code = duelErrorCode(error)
    if (code) return MESSAGES[code]
    if (error instanceof Error && error.message) return error.message
    return 'Something went wrong. Try again.'
}
