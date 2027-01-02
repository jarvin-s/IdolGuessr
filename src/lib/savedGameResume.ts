export type ImageMode = 'pixelated' | 'zoom'
export type InfiniteDifficulty = 'easy' | 'normal' | 'hard' | 'challenger'
export type GroupFilter = 'boy-group' | 'girl-group' | 'both'

function isInfiniteDifficulty(value: unknown): value is InfiniteDifficulty {
    return value === 'easy' || value === 'normal' || value === 'hard' || value === 'challenger'
}

function isImageMode(value: unknown): value is ImageMode {
    return value === 'pixelated' || value === 'zoom'
}

export interface VisualSlotGame {
    mode: string
    difficulty: string
    image_mode: string
    last_outcome?: string | null
    updated_at?: string | null
    guesses?: unknown
    idol?: { img_bucket?: string; group_category?: string; base64_group?: string } | null
    queue?: Array<{ img_bucket?: string; group_category?: string; base64_group?: string } | null>
    queue_index?: number
}

export interface VisualStreakRow {
    mode: string
    difficulty: string
    image_mode: string
    current_streak: number
}

export interface UnfinishedVisualRun {
    difficulty: InfiniteDifficulty
    imageMode: ImageMode
    currentStreak: number
    guessesUsed: number
    updatedAt: string | null
}

export function parseGroupFilter(value: unknown): GroupFilter | null {
    return value === 'boy-group' || value === 'girl-group' || value === 'both' ? value : null
}

export function parseNameList(value: unknown): string[] {
    if (!Array.isArray(value)) return []
    return value.filter((name): name is string => typeof name === 'string' && name.trim() !== '')
}

export function parseGenList(value: unknown): number[] | null {
    if (!Array.isArray(value)) return null
    const gens = [
        ...new Set(
            value.filter((gen): gen is number => typeof gen === 'number' && gen >= 2 && gen <= 5),
        ),
    ].sort((left, right) => left - right)
    return gens.length > 0 ? gens : null
}

function playableVisualIdol(
    idol:
        | {
              img_bucket?: string
              group_category?: string
              base64_group?: string
          }
        | null
        | undefined,
) {
    return Boolean(idol && (idol.img_bucket || idol.group_category || idol.base64_group))
}

export function visualGameUnfinished(game: VisualSlotGame): boolean {
    if (game.mode !== 'infinite' || game.last_outcome === 'lost') return false
    if (playableVisualIdol(game.idol)) return true
    const queue = game.queue ?? []
    const cursor = game.queue_index ?? 0
    if (playableVisualIdol(queue[cursor])) return true
    return game.last_outcome === 'won' && playableVisualIdol(queue[cursor + 1])
}

function guessesUsed(guesses: VisualSlotGame['guesses']): number {
    if (!Array.isArray(guesses)) return 0
    return guesses.filter((guess) => guess === 'correct' || guess === 'incorrect').length
}

export function listUnfinishedVisualRuns(
    games: VisualSlotGame[],
    streaks: VisualStreakRow[] = [],
): UnfinishedVisualRun[] {
    return games
        .filter(visualGameUnfinished)
        .flatMap((game) => {
            if (!isInfiniteDifficulty(game.difficulty) || !isImageMode(game.image_mode)) return []
            const streak = streaks.find(
                (row) =>
                    row.mode === 'infinite' &&
                    row.difficulty === game.difficulty &&
                    row.image_mode === game.image_mode,
            )
            return [
                {
                    difficulty: game.difficulty,
                    imageMode: game.image_mode,
                    currentStreak: streak?.current_streak ?? 0,
                    guessesUsed: guessesUsed(game.guesses),
                    updatedAt: game.updated_at ?? null,
                },
            ]
        })
        .sort((left, right) => {
            const leftAt = Date.parse(left.updatedAt ?? '') || 0
            const rightAt = Date.parse(right.updatedAt ?? '') || 0
            return rightAt - leftAt
        })
}

export function pickVisualResumeSlot(
    games: VisualSlotGame[],
    profileDifficulty: InfiniteDifficulty,
    profileImageMode: ImageMode,
): { difficulty: InfiniteDifficulty; imageMode: ImageMode } {
    const unfinished = games
        .filter(visualGameUnfinished)
        .slice()
        .sort((left, right) => {
            const leftAt = Date.parse(left.updated_at ?? '') || 0
            const rightAt = Date.parse(right.updated_at ?? '') || 0
            return rightAt - leftAt
        })
    const latest = unfinished[0]
    if (
        latest &&
        isInfiniteDifficulty(latest.difficulty) &&
        isImageMode(latest.image_mode)
    ) {
        return { difficulty: latest.difficulty, imageMode: latest.image_mode }
    }

    const profileGame = games.find(
        (game) =>
            game.mode === 'infinite' &&
            game.difficulty === profileDifficulty &&
            game.image_mode === profileImageMode,
    )
    if (profileGame && visualGameUnfinished(profileGame)) {
        return { difficulty: profileDifficulty, imageMode: profileImageMode }
    }

    return { difficulty: profileDifficulty, imageMode: profileImageMode }
}

export function encoreResumeAvailable(game: { mode?: string; difficulty?: string; status?: string | null } | null) {
    return Boolean(game && game.mode === 'encore' && game.difficulty === 'infinite' && game.status)
}

const VISUAL_DIFFICULTIES: InfiniteDifficulty[] = ['easy', 'normal', 'hard', 'challenger']

export function visualSlotInProgress(
    runs: UnfinishedVisualRun[],
    difficulty: InfiniteDifficulty,
    imageMode: ImageMode,
) {
    return runs.some((run) => run.difficulty === difficulty && run.imageMode === imageMode)
}

export function firstAvailableVisualDifficulty(
    runs: UnfinishedVisualRun[],
    imageMode: ImageMode,
    preferred: InfiniteDifficulty,
): InfiniteDifficulty | null {
    if (!visualSlotInProgress(runs, preferred, imageMode)) return preferred
    return VISUAL_DIFFICULTIES.find((difficulty) => !visualSlotInProgress(runs, difficulty, imageMode)) ?? null
}
