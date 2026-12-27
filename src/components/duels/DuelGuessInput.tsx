'use client'

import { useEffect, useState } from 'react'
import IdolTextInput from '@/components/input/IdolTextInput'
import idolNames from '@/data/idolNames.json'

const NAMES = new Set((idolNames as string[]).map((name) => name.toUpperCase()))

export default function DuelGuessInput({
    onSubmit,
    disabled,
    done,
    correct,
    correctAnswer = '',
    roundNo,
}: {
    onSubmit: (guess: string) => Promise<{ correct: boolean } | void>
    disabled: boolean
    done: boolean
    correct: boolean
    correctAnswer?: string
    roundNo: number
}) {
    const [notInList, setNotInList] = useState(false)
    const [busy, setBusy] = useState(false)
    const [flash, setFlash] = useState(false)

    useEffect(() => {
        if (!notInList && !flash) return
        const timer = window.setTimeout(() => {
            setNotInList(false)
            setFlash(false)
        }, 1000)
        return () => window.clearTimeout(timer)
    }, [notInList, flash])

    const submit = async (guess: string) => {
        if (done || disabled || busy) return
        const normalizedGuess = guess.trim().toUpperCase()
        if (!NAMES.has(normalizedGuess)) {
            setNotInList(true)
            return
        }
        setBusy(true)
        try {
            const result = await onSubmit(normalizedGuess)
            if (result && result.correct === false) setFlash(true)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className='w-full'>
            {done && !correct ? (
                <p className='py-3 text-center text-sm font-medium text-zinc-500'>
                    No guesses left. Waiting for others...
                </p>
            ) : (
                <>
                    <IdolTextInput
                        onSubmit={(guess) => void submit(guess)}
                        disabled={disabled || done}
                        busy={busy}
                        notInList={notInList}
                        isAnimating={flash}
                        gameWon={correct}
                        correctAnswer={correctAnswer}
                        revealOnWin
                        resetKey={roundNo}
                    />
                    {correct ? (
                        <p className='pt-2 text-center text-sm font-medium text-zinc-500'>
                            Waiting for others...
                        </p>
                    ) : null}
                </>
            )}
        </div>
    )
}
