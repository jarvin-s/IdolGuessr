interface ShareResultProps {
    mode: 'Visual' | 'Classic'
    number?: number | null
    result: string
    guessCount: number
}

function guessCountLine(count: number) {
    const label = count === 1 ? 'guess' : 'guesses'
    return `${count} ${label}`
}

export function formatShareResult({ mode, number, result, guessCount }: ShareResultProps): string {
    const dateStr = new Date().toLocaleDateString('en-GB')
    const heading = number != null && number > 0 ? `${mode} #${number}` : mode
    const link = mode === 'Classic' ? 'idolguessr.fun/classic' : 'idolguessr.fun'
    return `IdolGuessr ${dateStr}\n\n${heading}\n${result}\n${guessCountLine(guessCount)}\n\n${link}`
}

interface GenerateShareTextProps {
    guessCount: number
    isWin: boolean
    number?: number | null
}

export function generateShareText({ guessCount, isWin, number }: GenerateShareTextProps): string {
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

