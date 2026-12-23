import Image from 'next/image'
import AttributeCell from '@/components/classic/AttributeCell'
import { idolPortrait, type ClassicFeedback } from '@/lib/classic'
import { GUESS_COLUMNS } from '@/components/classic/columns'

export const FLIP_MS = 850
export const FLIP_STAGGER_MS = 160

type GuessColumn = (typeof GUESS_COLUMNS)[number]

export function classicRevealMs(columnCount = GUESS_COLUMNS.length) {
    return FLIP_MS + FLIP_STAGGER_MS * Math.max(columnCount - 1, 0)
}

export default function GuessRow({
    guess,
    columns = GUESS_COLUMNS,
    animate = false,
    onRevealEnd,
}: {
    guess: ClassicFeedback
    columns?: GuessColumn[]
    animate?: boolean
    onRevealEnd?: () => void
}) {
    const portrait = idolPortrait(guess)

    return (
        <div className='contents'>
            <div className='relative h-30 w-full overflow-hidden rounded-md border border-zinc-300 bg-zinc-900 dark:border-zinc-700'>
                {portrait ? (
                    <Image
                        src={portrait}
                        alt=''
                        width={120}
                        height={120}
                        className='h-full w-full object-cover'
                        unoptimized
                    />
                ) : (
                    <div className='h-full w-full bg-zinc-200 dark:bg-zinc-800' />
                )}
                <span className='absolute bottom-0 left-1/2 max-w-[calc(100%-0.75rem)] -translate-x-1/2 truncate bg-pink-700 px-1.5 py-0.5 text-center text-xs rounded-t-md font-semibold text-white'>
                    {guess.name}
                </span>
            </div>
            {columns.map((column, index) => {
                const tile = guess[column.key]
                return (
                <AttributeCell
                    key={column.key}
                    column={column.key}
                    value={tile?.value ?? null}
                    status={tile?.status ?? 'wrong'}
                    matched={tile?.matched}
                    animate={animate}
                    flipMs={FLIP_MS}
                    delay={animate ? FLIP_STAGGER_MS * index : 0}
                    onFlipEnd={index === columns.length - 1 ? onRevealEnd : undefined}
                />
                )
            })}
        </div>
    )
}
