const SONG_STAGE_LABELS = ['0.1s', '0.5s', '2s', '8s', '15s'] as const

export type SongShareStatus = 'wrong' | 'skip' | 'correct' | 'unused'

interface ShareResultProps {
    mode: 'Visual' | 'Classic' | 'Song'
    number?: number | null
    result: string
    guessCount: number
    summaryLine?: string
}

function guessCountLine(count: number) {
    const label = count === 1 ? 'guess' : 'guesses'
    return `${count} ${label}`
}

export function formatShareResult({
    mode,
    number,
    result,
    guessCount,
    summaryLine,
}: ShareResultProps): string {
    const dateStr = new Date().toLocaleDateString('en-GB')
    const heading = number != null && number > 0 ? `${mode} #${number}` : mode
    const link =
        mode === 'Classic'
            ? 'idolguessr.fun/classic'
            : mode === 'Song'
              ? 'idolguessr.fun/song'
              : 'idolguessr.fun'
    const lastLine = summaryLine ?? guessCountLine(guessCount)
    return `IdolGuessr ${dateStr}\n\n${heading}\n${result}\n${lastLine}\n\n${link}`
}

interface GenerateShareTextProps {
    guessCount: number
    isWin: boolean
    number?: number | null
}

export function generateShareText({
    guessCount,
    isWin,
    number,
}: GenerateShareTextProps): string {
    let blocks = ''
    for (let i = 0; i < 6; i++) {
        if (isWin && i === guessCount - 1) {
            blocks += '🟩'
        } else if (i < guessCount) {
            blocks += '⬛'
        } else {
            blocks += '⬜'
        }
    }

    return formatShareResult({ mode: 'Visual', number, result: blocks, guessCount })
}

export function songShareText(
    statuses: readonly SongShareStatus[],
    solvedStage: number | null,
    number?: number | null
): string {
    const blocks = Array.from({ length: 5 }, (_, index) => {
        const status = statuses[index] ?? 'unused'
        if (status === 'correct') return '🟩'
        if (status === 'wrong') return '🟥'
        if (status === 'skip') return '⬛'
        return '⬜'
    }).join('')

    const label =
        solvedStage != null && solvedStage >= 1 && solvedStage <= 5
            ? `Got it in ${SONG_STAGE_LABELS[solvedStage - 1]}`
            : 'Missed it'

    return formatShareResult({
        mode: 'Song',
        number,
        result: blocks,
        guessCount: solvedStage ?? 5,
        summaryLine: label,
    })
}
