'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export function formatMultiplier(value: number) {
    const multiplier = Number(value)
    if (!Number.isFinite(multiplier)) return 'x1'
    return `x${Number.isInteger(multiplier) ? multiplier.toFixed(0) : multiplier.toFixed(1)}`
}

export default function MultiplierBadge({ multiplier }: { multiplier: number }) {
    const reduce = useReducedMotion()
    if (multiplier <= 1) return null
    const label = formatMultiplier(multiplier)
    return (
        <AnimatePresence mode='wait'>
            <motion.span
                key={label}
                initial={reduce ? { opacity: 0 } : { scale: 0.4, rotate: -10, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { scale: 1, rotate: 0, opacity: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={
                    reduce
                        ? { duration: 0.15 }
                        : { type: 'spring', stiffness: 420, damping: 12 }
                }
                className='rounded-full bg-amber-300 px-3 py-1 text-xl font-black text-amber-950'
            >
                {label}
            </motion.span>
        </AnimatePresence>
    )
}
