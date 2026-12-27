import type { ReactNode } from 'react'
import Image from 'next/image'
import AttributeCell from '@/components/classic/AttributeCell'
import { GUESS_COLUMNS } from '@/components/classic/columns'
import { FLIP_MS, FLIP_STAGGER_MS } from '@/components/classic/GuessRow'
import { idolPortrait, type ClassicFeedback } from '@/lib/classic'

const CARD_ROWS = [
    ['group', 'agency'],
    ['positions', 'gender', 'nationality'],
    ['gen', 'birth_year', 'height'],
] as const

const TILE_ORDER = CARD_ROWS.flat()

const COLUMNS = Object.fromEntries(
    GUESS_COLUMNS.map((column) => [column.key, column])
) as Record<
    (typeof GUESS_COLUMNS)[number]['key'],
    (typeof GUESS_COLUMNS)[number]
>

type TileKey = (typeof TILE_ORDER)[number]

function partCount(value: string | number | null | undefined) {
    if (value == null || value === '') return 0
    return String(value)
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean).length
}

function positionsNeedRoom(guess: ClassicFeedback) {
    const count = partCount(guess.positions.value)
    return count > 2 || (guess.positions.status === 'partial' && count > 1)
}

function nationalityNeedsRoom(guess: ClassicFeedback) {
    return partCount(guess.nationality.value) > 1
}

export default function GuessCard({
    guess,
    animate = false,
    onRevealEnd,
}: {
    guess: ClassicFeedback
    animate?: boolean
    onRevealEnd?: () => void
}) {
    const portrait = idolPortrait(guess)
    const positionsTall = positionsNeedRoom(guess)
    const nationalityTall = nationalityNeedsRoom(guess)

    const renderTile = (key: TileKey, className?: string) => {
        const column = COLUMNS[key]
        const tile = guess[column.key]
        const index = TILE_ORDER.indexOf(key)
        return (
            <div key={column.key} className={className}>
                <AttributeCell
                    column={column.key}
                    label={column.label}
                    layout='card'
                    value={tile?.value ?? null}
                    status={tile?.status ?? 'wrong'}
                    matched={tile?.matched}
                    animate={animate}
                    flipMs={FLIP_MS}
                    delay={animate ? FLIP_STAGGER_MS * index : 0}
                    onFlipEnd={
                        index === TILE_ORDER.length - 1
                            ? onRevealEnd
                            : undefined
                    }
                />
            </div>
        )
    }

    return (
        <article className='p-3 text-white'>
            <header className='mb-3 flex items-center gap-3'>
                {portrait ? (
                    <Image
                        src={portrait}
                        alt=''
                        width={80}
                        height={80}
                        className='h-20 w-20 shrink-0 rounded-full object-cover'
                        unoptimized
                    />
                ) : (
                    <div className='h-10 w-10 shrink-0 rounded-full bg-zinc-800' />
                )}
                <h2 className='min-w-0 truncate text-xl font-bold md:text-2xl'>
                    {guess.name}
                </h2>
            </header>
            <div className='flex flex-col gap-2'>
                <div className='grid grid-cols-2 gap-2'>
                    {renderTile('group')}
                    {renderTile('agency')}
                </div>
                <MiddleTiles
                    positionsTall={positionsTall}
                    nationalityTall={nationalityTall}
                    renderTile={renderTile}
                />
                <div className='grid grid-cols-3 gap-2'>
                    {renderTile('gen')}
                    {renderTile('birth_year')}
                    {renderTile('height')}
                </div>
            </div>
        </article>
    )
}

function MiddleTiles({
    positionsTall,
    nationalityTall,
    renderTile,
}: {
    positionsTall: boolean
    nationalityTall: boolean
    renderTile: (key: TileKey, className?: string) => ReactNode
}) {
    if (positionsTall && nationalityTall) {
        return (
            <div className='grid grid-cols-2 gap-2'>
                {renderTile('positions')}
                {renderTile('nationality')}
                {renderTile('gender', 'col-span-2')}
            </div>
        )
    }

    if (nationalityTall) {
        return (
            <div className='grid grid-cols-2 gap-2'>
                {renderTile('positions')}
                {renderTile('nationality', 'row-span-2')}
                {renderTile('gender')}
            </div>
        )
    }

    if (positionsTall) {
        return (
            <div className='grid grid-cols-2 gap-2'>
                {renderTile('positions', 'row-span-2')}
                {renderTile('gender')}
                {renderTile('nationality')}
            </div>
        )
    }

    return (
        <div className='grid grid-cols-3 gap-2'>
            {renderTile('positions')}
            {renderTile('gender')}
            {renderTile('nationality')}
        </div>
    )
}
