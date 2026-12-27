'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export default function ClassicLayoutTip({
    visible,
    onDismiss,
    onOpenSettings,
}: {
    visible: boolean
    onDismiss: () => void
    onOpenSettings: () => void
}) {
    const reduced = useReducedMotion() === true

    return (
        <AnimatePresence>
            {visible ? (
                <motion.div
                    key='classic-layout-tip'
                    initial={
                        reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: reduced ? 0 : 0.2 }}
                    className='absolute top-full left-0 z-[120] mt-2 w-[min(100%,20rem)]'
                    role='status'
                >
                    <div className='relative rounded-md bg-zinc-900 px-3 py-2.5 text-white shadow-md dark:bg-zinc-100 dark:text-zinc-900'>
                        <span
                            aria-hidden='true'
                            className='absolute -top-1 left-5 h-2.5 w-2.5 rotate-45 bg-zinc-900 dark:bg-zinc-100'
                        />
                        <p className='pr-6 text-sm leading-snug font-bold'>
                            Classic layout
                        </p>
                        <p className='mt-1 pr-6 text-sm leading-snug text-white/80 dark:text-zinc-600'>
                            Classic guesses can show as cards or a horizontal
                            attribute row. You can change this in Settings.
                        </p>
                        <button
                            type='button'
                            onClick={onOpenSettings}
                            className='mt-2 cursor-pointer rounded-full bg-pink-600 px-3 py-1 text-sm font-bold text-white hover:bg-pink-700'
                        >
                            Open settings
                        </button>
                        <button
                            type='button'
                            onClick={onDismiss}
                            aria-label='Dismiss tip'
                            className='absolute top-2 right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white dark:text-zinc-500 dark:hover:bg-zinc-900/10 dark:hover:text-zinc-900'
                        >
                            <svg
                                className='h-3.5 w-3.5'
                                fill='none'
                                stroke='currentColor'
                                viewBox='0 0 24 24'
                                aria-hidden='true'
                            >
                                <path
                                    strokeLinecap='round'
                                    strokeLinejoin='round'
                                    strokeWidth={2}
                                    d='M6 18L18 6M6 6l12 12'
                                />
                            </svg>
                        </button>
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
