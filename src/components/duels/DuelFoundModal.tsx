'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { COUNTDOWN_SECONDS } from '@/lib/duels/constants'

export default function DuelFoundModal({
    opponent,
    secondsUntilStart,
    showTitle = true,
}: {
    opponent: string
    secondsUntilStart: number
    showTitle?: boolean
}) {
    const reduce = useReducedMotion()
    const counting = secondsUntilStart > 0 && secondsUntilStart <= COUNTDOWN_SECONDS
    const label = counting
        ? String(Math.max(1, Math.ceil(Math.min(secondsUntilStart, COUNTDOWN_SECONDS))))
        : null

    return (
        <div className='fixed inset-0 z-600 flex items-center justify-center bg-black/40 px-4'>
            <div
                className='modal-fade-in w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby={showTitle ? 'duel-found-title' : 'duel-found-opponent'}
            >
                {showTitle ? (
                    <h2 id='duel-found-title' className='text-2xl font-bold'>
                        Duel found!
                    </h2>
                ) : null}
                <p className={`text-base text-gray-500 dark:text-zinc-400 ${showTitle ? 'mt-2' : ''}`}>
                    You are playing against
                </p>
                <p id='duel-found-opponent' className='mt-1 text-xl font-bold'>
                    {opponent}
                </p>
                <div className='mt-6 flex h-24 items-center justify-center' aria-live='polite'>
                    {label ? (
                        <AnimatePresence mode='wait'>
                            <motion.span
                                key={label}
                                initial={reduce ? { opacity: 0 } : { scale: 1.6, opacity: 0 }}
                                animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                                exit={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                                transition={{ duration: 0.25 }}
                                className='text-6xl font-bold text-pink-600 tabular-nums'
                            >
                                {label}
                            </motion.span>
                        </AnimatePresence>
                    ) : (
                        <p className='text-sm font-semibold tracking-[0.16em] text-zinc-500 uppercase'>
                            Get ready
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
