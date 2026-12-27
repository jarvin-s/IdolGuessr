'use client'

import { useState } from 'react'
import localFont from 'next/font/local'
import GuessNameTooltip from '@/components/game/GuessNameTooltip'

const proximanovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export default function VisualGuessIndicator({
    guesses,
    guessNames = [],
}: {
    guesses: Array<'empty' | 'correct' | 'incorrect'>
    guessNames?: string[]
}) {
    const [openGuessTip, setOpenGuessTip] = useState<number | null>(null)
    const maxGuesses = guesses.length
    const used = guesses.filter((guess) => guess !== 'empty').length

    return (
        <div className='pointer-events-none absolute inset-x-0 bottom-2 z-200 flex justify-center px-2 md:bottom-4 md:px-10'>
            <div className='inline-flex max-w-full items-center gap-2 rounded-md border border-gray-300/60 bg-zinc-900/70 px-6 py-2.5 md:h-12 md:gap-4 md:px-4 md:py-0 dark:border-zinc-600/60'>
                <h1
                    className={`${proximanovaBold.className} text-xl leading-none text-white uppercase`}
                >
                    Guess {used}/{maxGuesses}
                </h1>
                <div className='pointer-events-auto flex items-center gap-1 md:gap-2.5'>
                    {guesses.map((guess, index) => (
                        <GuessNameTooltip
                            key={index}
                            guess={guess}
                            name={guessNames[index]}
                            open={openGuessTip === index}
                            onOpenChange={(next) =>
                                setOpenGuessTip(next ? index : null)
                            }
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}

export function visualGuessSlots(
    names: string[],
    maxGuesses: number,
    solved: boolean,
): Array<'empty' | 'correct' | 'incorrect'> {
    return Array.from({ length: maxGuesses }, (_, index) => {
        if (index >= names.length) return 'empty'
        if (solved && index === names.length - 1) return 'correct'
        return 'incorrect'
    })
}
