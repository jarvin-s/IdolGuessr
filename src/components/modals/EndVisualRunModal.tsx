'use client'

import { motion, useReducedMotion } from 'motion/react'

interface EndVisualRunModalProps {
    open: boolean
    busy?: boolean
    onCancel: () => void
    onConfirm: () => void
}

export default function EndVisualRunModal({
    open,
    busy = false,
    onCancel,
    onConfirm,
}: EndVisualRunModalProps) {
    const reduceMotion = useReducedMotion()

    if (!open) return null

    return (
        <div className='fixed inset-0 z-[600] flex items-center justify-center bg-black/40 px-4'>
            <motion.div
                className='relative w-full max-w-sm rounded-md bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
                role='dialog'
                aria-modal='true'
                aria-labelledby='end-visual-run-title'
            >
                <h2 id='end-visual-run-title' className='text-xl font-bold'>
                    End this run?
                </h2>
                <p className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                    This ends the current run and resets that streak.
                </p>
                <div className='mt-6 flex justify-center gap-2'>
                    <button
                        type='button'
                        disabled={busy}
                        onClick={onCancel}
                        className='cursor-pointer rounded-full bg-gray-200 px-4 py-1 text-lg font-bold uppercase hover:bg-gray-300 disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    >
                        Cancel
                    </button>
                    <button
                        type='button'
                        disabled={busy}
                        onClick={onConfirm}
                        className='cursor-pointer rounded-full bg-red-600 px-4 py-1 text-lg font-bold text-white uppercase hover:bg-red-700 disabled:opacity-50'
                    >
                        End run
                    </button>
                </div>
            </motion.div>
        </div>
    )
}
