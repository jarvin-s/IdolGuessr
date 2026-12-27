import GuessCard from '@/components/classic/GuessCard'
import GuessRow from '@/components/classic/GuessRow'
import { GUESS_COLUMNS } from '@/components/classic/columns'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import type { ClassicFeedback } from '@/lib/classic'
import localFont from 'next/font/local'

const maleoTrials = localFont({
    src: '../../../public/fonts/maleotrials-black.otf',
})

const proximaNova = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

const headingClass =
    'flex items-end justify-center px-0.5 text-center text-2xl leading-tight text-black uppercase dark:text-white ' +
    maleoTrials.className

export default function GuessGrid({
    guesses,
    newestId,
    onRevealEnd,
    fit = false,
    cards = false,
}: {
    guesses: ClassicFeedback[]
    newestId: number | null
    onRevealEnd?: () => void
    fit?: boolean
    cards?: boolean
}) {
    const { attributeReveal } = useColorblind()
    if (guesses.length === 0) {
        return (
            <p className='mt-8 text-center text-sm text-gray-500 dark:text-zinc-400'>
                Type an idol to see how close you are.
            </p>
        )
    }

    const rows = [...guesses].reverse()

    if (cards) {
        return (
            <div
                className={`mx-auto mt-6 flex w-full max-w-md flex-col gap-3 ${proximaNova.className}`}
            >
                {rows.map((guess) => (
                    <GuessCard
                        key={guess.id}
                        guess={guess}
                        animate={attributeReveal && guess.id === newestId}
                        onRevealEnd={guess.id === newestId ? onRevealEnd : undefined}
                    />
                ))}
            </div>
        )
    }

    return (
        <div className={fit ? 'mt-6 w-full pb-2' : 'mt-6 min-w-0 overflow-x-auto pb-2'}>
            <div
                className={`mx-auto grid gap-x-1.5 gap-y-1.5 ${fit ? 'w-full [&_*]:min-w-0' : 'w-max'} ${proximaNova.className}`}
                style={{
                    perspective: '1200px',
                    gridTemplateColumns: fit
                        ? `repeat(${GUESS_COLUMNS.length + 1}, minmax(0, 7.5rem))`
                        : `7.5rem repeat(${GUESS_COLUMNS.length}, 7.5rem)`,
                    justifyContent: fit ? 'center' : undefined,
                }}
            >
                <div className={headingClass}>Idol</div>
                {GUESS_COLUMNS.map((column) => (
                    <div key={column.key} className={headingClass}>
                        {column.label}
                    </div>
                ))}
                {rows.map((guess) => (
                    <GuessRow
                        key={guess.id}
                        guess={guess}
                        animate={attributeReveal && guess.id === newestId}
                        onRevealEnd={guess.id === newestId ? onRevealEnd : undefined}
                    />
                ))}
            </div>
        </div>
    )
}
