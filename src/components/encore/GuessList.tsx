'use client'

import { motion } from 'motion/react'
import { ENCORE_STAGE_LABELS, type EncoreGuessEntry } from '@/lib/encore'

export interface GuessListProps {
    guesses: readonly EncoreGuessEntry[]
}

export default function GuessList({ guesses }: GuessListProps) {
    return (
        <div className='w-full space-y-2'>
            {Array.from({ length: 5 }, (_, idx) => {
                const entry = guesses[idx]
                const label = ENCORE_STAGE_LABELS[idx]

                if (!entry) {
                    return (
                        <div
                            key={idx}
                            className='flex h-11 items-center gap-3 rounded-xl border border-dashed border-gray-200 px-3.5 text-sm text-gray-400 dark:border-zinc-800 dark:text-zinc-600'
                        >
                            <span className='w-9 shrink-0 font-mono text-xs font-semibold'>
                                {label}
                            </span>
                            <span>-</span>
                        </div>
                    )
                }

                if (entry.type === 'skip') {
                    return (
                        <motion.div
                            key={`skip-${idx}`}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className='flex h-11 items-center gap-3 rounded-xl border border-gray-200 bg-gray-100 px-3.5 text-sm font-medium text-gray-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                        >
                            <span className='w-9 shrink-0 font-mono text-xs font-semibold'>
                                {label}
                            </span>
                            <span className='inline-flex items-center gap-1.5'>
                                <span aria-hidden>⬛</span> Skipped
                            </span>
                        </motion.div>
                    )
                }

                if (entry.type === 'correct') {
                    return (
                        <motion.div
                            key={`correct-${idx}`}
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className='flex h-11 items-center gap-3 rounded-xl border border-green-500/40 bg-green-50 px-3.5 text-sm font-semibold text-green-800 dark:bg-green-950/50 dark:text-green-200'
                        >
                            <span className='w-9 shrink-0 font-mono text-xs'>
                                {label}
                            </span>
                            <span className='truncate'>
                                🟩 {entry.title} - {entry.artist}
                            </span>
                        </motion.div>
                    )
                }

                return (
                    <motion.div
                        key={`wrong-${idx}-${entry.track_id ?? ''}`}
                        initial={{ x: -8, opacity: 0.8 }}
                        animate={{ x: [0, -6, 6, -4, 4, 0], opacity: 1 }}
                        transition={{ duration: 0.32 }}
                        className='flex h-11 items-center gap-3 rounded-xl border border-red-500/40 bg-red-50 px-3.5 text-sm font-medium text-red-800 dark:bg-red-950/50 dark:text-red-200'
                    >
                        <span className='w-9 shrink-0 font-mono text-xs font-semibold'>
                            {label}
                        </span>
                        <span className='truncate'>
                            🟥 {entry.title} - {entry.artist}
                        </span>
                    </motion.div>
                )
            })}
        </div>
    )
}
