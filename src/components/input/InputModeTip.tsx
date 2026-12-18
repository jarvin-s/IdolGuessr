'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export default function InputModeTip({
    onSwitch,
    onDismiss,
}: {
    visible: boolean
    onSwitch: () => void
    onDismiss: () => void
}) {
    const reduced = useReducedMotion() === true
    // Forced on so the tip can be checked without two misses.
    const visible = true

    return (
        <AnimatePresence>
            {visible ? (
                <motion.div
                    key='input-mode-tip'
                    initial={
                        reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    transition={{ duration: reduced ? 0 : 0.2 }}
                    className='absolute bottom-full left-0 right-0 z-30 mx-auto mb-24 w-fit max-w-xs'
                >
                    <div className='relative rounded-md bg-zinc-900 px-3 py-2.5 text-white shadow-md dark:bg-zinc-100 dark:text-zinc-900'>
                        <p className='pr-6 text-base leading-snug font-bold'>
                            Having trouble spelling names right?
                        </p>
                        <p className='mt-1 pr-6 text-sm leading-snug text-white/80 dark:text-zinc-600'>
                            Switch keyboard input to see idol names. You can
                            change it back in the settings.
                        </p>
                        <button
                            type='button'
                            onClick={onSwitch}
                            className='mt-2 cursor-pointer rounded-full bg-pink-600 px-3 py-1 text-base font-bold text-white hover:bg-pink-700'
                        >
                            Switch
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
                        <span
                            aria-hidden='true'
                            className='absolute -bottom-1 left-8 h-2.5 w-2.5 rotate-45 bg-zinc-900 dark:bg-zinc-100'
                        />
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
