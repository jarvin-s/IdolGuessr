'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { formatMultiplier } from '@/components/duels/MultiplierBadge'

export default function MatchCountdown({
    secondsToStart,
    multiplier = 1,
}: {
    secondsToStart: number
    multiplier?: number
}) {
    const reduce = useReducedMotion()
    const label = secondsToStart > 0 ? String(Math.ceil(secondsToStart)) : 'GO'
    const bonus = multiplier > 1 ? `${formatMultiplier(multiplier)} DAMAGE` : ''
    return (
        <div className='pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center'>
            <AnimatePresence mode='wait'>
                <motion.span
                    key={label}
                    initial={reduce ? { opacity: 0 } : { scale: 2, opacity: 0 }}
                    animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className='text-6xl font-bold text-white drop-shadow-lg sm:text-8xl'
                    style={{ color: '#ffffff' }}
                >
                    {label}
                </motion.span>
            </AnimatePresence>
            {bonus ? (
                <motion.span
                    initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 320, damping: 16 }}
                    className='mt-2 rounded-full bg-amber-300 px-3 py-1 text-sm font-black tracking-wide text-amber-950'
                >
                    {bonus}
                </motion.span>
            ) : null}
        </div>
    )
}
