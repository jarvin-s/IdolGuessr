'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import FireIcon from '@/components/icons/FireIcon'
import PinkButton from '@/components/ui/PinkButton'
import {
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'
import type { UnfinishedVisualRun } from '@/lib/savedGameResume'

interface SavedVisualRunsModalProps {
    runs: UnfinishedVisualRun[]
    busy?: boolean
    onContinue: (difficulty: InfiniteDifficulty, imageMode: ImageMode) => void
    onTerminate: (difficulty: InfiniteDifficulty, imageMode: ImageMode) => void
    onStartAnother: () => void
}

function runKey(run: UnfinishedVisualRun) {
    return `${run.difficulty}:${run.imageMode}`
}

export default function SavedVisualRunsModal({
    runs,
    busy = false,
    onContinue,
    onTerminate,
    onStartAnother,
}: SavedVisualRunsModalProps) {
    const reduceMotion = useReducedMotion()
    const [pendingTerminate, setPendingTerminate] =
        useState<UnfinishedVisualRun | null>(null)
    const listRef = useRef<HTMLUListElement>(null)
    const [listMaxHeight, setListMaxHeight] = useState<number>()
    const listScrolls = runs.length >= 4

    useLayoutEffect(() => {
        const updateListHeight = () => {
            if (!listScrolls) {
                setListMaxHeight(undefined)
                return
            }
            const list = listRef.current
            const firstItem = list?.querySelector('li')
            if (!list || !firstItem) return
            const itemHeight = firstItem.getBoundingClientRect().height
            const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 12
            setListMaxHeight(itemHeight * 3.5 + gap * 3)
        }

        updateListHeight()
        window.addEventListener('resize', updateListHeight)
        return () => window.removeEventListener('resize', updateListHeight)
    }, [listScrolls, runs])

    return (
        <div className='fixed top-14 right-0 bottom-0 left-0 z-[300] overflow-hidden p-4'>
            <div className='flex h-full items-center justify-center'>
                <motion.div
                    className='relative flex max-h-full w-full max-w-sm flex-col rounded-md bg-white p-8 dark:bg-zinc-900'
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: reduceMotion ? 0 : 0.22,
                        ease: 'easeOut',
                    }}
                    role='dialog'
                    aria-modal='true'
                    aria-labelledby='saved-visual-runs-title'
                >
                    <h2
                        id='saved-visual-runs-title'
                        className='mb-2 shrink-0 text-center text-xl font-bold uppercase md:text-2xl'
                    >
                        Saved runs
                    </h2>
                    <p className='mb-6 shrink-0 text-center text-sm text-gray-600 dark:text-zinc-400'>
                        Each difficulty and image style keeps its own streak.
                        Continue a saved run, or end it to reset that streak.
                    </p>

                    <ul
                        ref={listRef}
                        className={`mb-6 flex min-h-0 flex-col gap-3 ${
                            listScrolls
                                ? 'hide-scrollbar overflow-y-auto overscroll-contain'
                                : ''
                        }`}
                        style={
                            listMaxHeight
                                ? { maxHeight: listMaxHeight }
                                : undefined
                        }
                    >
                        {runs.map((run) => (
                            <li
                                key={runKey(run)}
                                className='border-2 border-gray-200 p-3 dark:border-zinc-700'
                            >
                                <div className='mb-3 flex items-start justify-between gap-3'>
                                    <div>
                                        <p className='font-bold'>
                                            {DIFFICULTY_LABELS[run.difficulty]}{' '}
                                            · {IMAGE_MODE_LABELS[run.imageMode]}
                                        </p>
                                        <p className='text-xs text-gray-500 dark:text-zinc-400'>
                                            {run.guessesUsed === 1
                                                ? '1 guess used'
                                                : `${run.guessesUsed} guesses used`}
                                        </p>
                                    </div>
                                    <p className='flex items-center gap-1 text-sm font-semibold'>
                                        {run.currentStreak}
                                        <FireIcon size={18} />
                                    </p>
                                </div>
                                <div className='flex gap-2'>
                                    <button
                                        type='button'
                                        disabled={busy}
                                        onClick={() =>
                                            onContinue(
                                                run.difficulty,
                                                run.imageMode
                                            )
                                        }
                                        className='flex-1 cursor-pointer rounded-full bg-black px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black'
                                    >
                                        Continue
                                    </button>
                                    <button
                                        type='button'
                                        disabled={busy}
                                        onClick={() => setPendingTerminate(run)}
                                        className='flex-1 cursor-pointer rounded-full bg-gray-200 px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:bg-zinc-800'
                                    >
                                        Terminate
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>

                    <div className='flex shrink-0 justify-center'>
                        <PinkButton
                            onClick={onStartAnother}
                            disabled={busy}
                            className='w-[220px]'
                        >
                            Start another
                        </PinkButton>
                    </div>
                </motion.div>
            </div>

            {pendingTerminate && (
                <div className='fixed inset-0 z-[310] flex items-center justify-center bg-black/40 px-4'>
                    <div
                        className='w-full max-w-sm rounded-md bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                        role='dialog'
                        aria-modal='true'
                        aria-labelledby='terminate-visual-run-title'
                    >
                        <h2
                            id='terminate-visual-run-title'
                            className='text-xl font-bold'
                        >
                            End this run?
                        </h2>
                        <p className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                            This ends your{' '}
                            {DIFFICULTY_LABELS[pendingTerminate.difficulty]}{' '}
                            {IMAGE_MODE_LABELS[pendingTerminate.imageMode]} run
                            and resets that streak.
                        </p>
                        <div className='mt-6 flex justify-center gap-2'>
                            <button
                                type='button'
                                disabled={busy}
                                onClick={() => setPendingTerminate(null)}
                                className='cursor-pointer rounded-full bg-gray-200 px-4 py-1 text-lg font-bold uppercase hover:bg-gray-300 disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                disabled={busy}
                                onClick={() => {
                                    const run = pendingTerminate
                                    setPendingTerminate(null)
                                    onTerminate(run.difficulty, run.imageMode)
                                }}
                                className='cursor-pointer rounded-full bg-red-600 px-4 py-1 text-lg font-bold text-white uppercase hover:bg-red-700 disabled:opacity-50'
                            >
                                End run
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
