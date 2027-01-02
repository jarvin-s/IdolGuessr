'use client'

import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import FireIcon from '@/components/icons/FireIcon'
import { easeCss, easeGrow } from './navMotion'

export default function NavTools({
    open,
    inert,
    tools,
    timer,
    currentStreak,
    onEndRun,
}: {
    open: boolean
    inert: boolean
    tools?: ReactNode
    timer?: string
    currentStreak?: number
    onEndRun?: () => void
}) {
    const reduced = useReducedMotion() === true
    const shown = !open

    return (
        <motion.div
            className='flex items-center gap-1.5'
            inert={inert}
            initial={false}
            animate={
                shown
                    ? { opacity: 1, scale: 1, filter: 'blur(0px)' }
                    : { opacity: 0, scale: 0.88, filter: 'blur(1.5px)' }
            }
            transition={
                reduced
                    ? { duration: 0 }
                    : shown
                      ? {
                            opacity: { duration: 0.2, delay: 0.14, ease: easeCss },
                            filter: { duration: 0.2, delay: 0.14, ease: easeCss },
                            scale: {
                                duration: 0.3,
                                delay: 0.14,
                                ease: easeGrow,
                            },
                        }
                      : {
                            opacity: { duration: 0.16, ease: easeCss },
                            filter: { duration: 0.16, ease: easeCss },
                            scale: { duration: 0.3, ease: easeGrow },
                        }
            }
        >
            {tools}
            {onEndRun ? (
                <button
                    type='button'
                    onClick={onEndRun}
                    className='cursor-pointer px-1 text-[10px] font-semibold tracking-wide text-gray-500 uppercase hover:text-gray-800 min-[600px]:text-xs dark:text-zinc-400 dark:hover:text-zinc-200'
                >
                    END RUN
                </button>
            ) : null}
            {timer ? (
                <div
                    className='flex flex-col items-end leading-none'
                    aria-label={`Next idol ${timer}`}
                >
                    <span className='text-[10px] font-medium tracking-widest text-gray-400 dark:text-zinc-500'>
                        NEXT IDOL
                    </span>
                    <span className='mt-0.5 font-mono text-sm font-bold text-black tabular-nums dark:text-zinc-100'>
                        {timer}
                    </span>
                </div>
            ) : null}
            {currentStreak !== undefined ? (
                <div
                    className='flex items-center gap-0.5 text-[#e09200]'
                    aria-label={`Streak ${currentStreak}`}
                >
                    <FireIcon size={22} />
                    <span className='text-lg font-bold tabular-nums'>
                        {currentStreak}
                    </span>
                </div>
            ) : null}
        </motion.div>
    )
}
