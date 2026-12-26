const DASH = '–'

const DIFFICULTY_LABELS: Record<string, string> = {
    easy: 'Easy',
    normal: 'Normal',
    hard: 'Hard',
    challenger: 'Challenger',
}

const IMAGE_MODE_LABELS: Record<string, string> = {
    pixelated: 'Pixelated',
    zoom: 'Zoomed',
}

export interface ProfileStreak {
    mode: string
    difficulty: string
    image_mode: string
    current_streak: number
    max_streak: number
    total_games: number
    total_wins: number
    win_guesses: number
    guess_distribution: Record<string, number> | null
    imported_max_streak: number
}

export function findProfileStreak<
    T extends Pick<ProfileStreak, 'mode' | 'difficulty' | 'image_mode'>,
>(rows: T[], mode: string, difficulty = '', imageMode = ''): T | null {
    return (
        rows.find(
            (row) =>
                row.mode === mode &&
                row.difficulty === difficulty &&
                row.image_mode === imageMode
        ) ?? null
    )
}

export function winRate(wins: number, games: number): string {
    if (games <= 0) return DASH
    return `${Math.round((wins / games) * 100)}%`
}

export function fractionWinRate(rate: number, games: number): string {
    if (games <= 0 || !Number.isFinite(rate)) return DASH
    return `${Math.round(rate * 100)}%`
}

export function countOrDash(value: number, games: number): string {
    if (games <= 0 || !Number.isFinite(value)) return DASH
    return String(value)
}

export function averageGuesses(
    row: Pick<ProfileStreak, 'mode' | 'total_wins' | 'win_guesses'> | null
): string {
    if (
        !row ||
        (row.mode !== 'classic' && row.mode !== 'encore') ||
        row.total_wins <= 0
    )
        return DASH
    const guesses = row.win_guesses ?? 0
    if (guesses <= 0) return DASH
    return (guesses / row.total_wins).toFixed(1)
}

export function distributionAverage(
    distribution: Record<string, number> | null | undefined,
    max = 6
): string {
    if (!distribution) return DASH
    let weighted = 0
    let total = 0
    for (let guess = 1; guess <= max; guess += 1) {
        const count = Number(distribution[String(guess)] ?? 0)
        if (!Number.isFinite(count) || count <= 0) continue
        weighted += count * guess
        total += count
    }
    if (total <= 0) return DASH
    return (weighted / total).toFixed(1)
}

export function rowTitle(
    row: Pick<ProfileStreak, 'mode' | 'difficulty' | 'image_mode'>
): string {
    const parts: string[] = []
    if (row.mode === 'classic' || row.mode === 'encore') {
        if (row.difficulty === 'daily') parts.push('Daily')
        if (row.difficulty === 'infinite') parts.push('Infinite')
    } else if (row.difficulty && row.difficulty in DIFFICULTY_LABELS) {
        parts.push(DIFFICULTY_LABELS[row.difficulty])
    }
    if (row.image_mode && row.image_mode in IMAGE_MODE_LABELS) {
        parts.push(IMAGE_MODE_LABELS[row.image_mode])
    }
    return parts.join(' · ')
}

export function formatJoinedDate(
    createdAt: string | null | undefined
): string | null {
    if (!createdAt) return null
    const date = new Date(createdAt)
    if (Number.isNaN(date.getTime())) return null
    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Amsterdam',
    })
}
