'use client'

import {
    AnimatePresence,
    motion,
    useReducedMotion,
    useSpring,
    useTransform,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { START_HP } from '@/lib/duels/constants'

export default function HealthBar({
    hp,
    max = START_HP,
    side,
    shake = false,
    hitKey = 0,
    damage = 0,
}: {
    hp: number
    max?: number
    side: 'left' | 'right'
    shake?: boolean
    hitKey?: number
    damage?: number
}) {
    const reduce = useReducedMotion()
    const pct = Math.max(0, Math.min(100, (hp / max) * 100))
    const spring = useSpring(hp, { stiffness: 80, damping: 20 })
    const text = useTransform(spring, (value) =>
        Math.round(value).toLocaleString()
    )
    const [burst, setBurst] = useState(0)
    const mounted = useRef(false)

    useEffect(() => {
        spring.set(hp)
    }, [hp, spring])

    useEffect(() => {
        if (!mounted.current) {
            mounted.current = true
            return
        }
        if (!hitKey || !damage) return
        setBurst(hitKey)
        const timer = window.setTimeout(() => setBurst(0), 900)
        return () => window.clearTimeout(timer)
    }, [hitKey, damage])

    const fill = 'bg-pink-500'
    const ghost = 'bg-pink-200'
    const shaking = !reduce && (shake || burst > 0)

    return (
        <div className='relative'>
            <AnimatePresence>
                {burst > 0 && damage > 0 ? (
                    <motion.span
                        key={burst}
                        className='pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 text-xl font-black text-red-500'
                        initial={
                            reduce
                                ? { opacity: 0 }
                                : { opacity: 0, y: 8, scale: 0.8 }
                        }
                        animate={
                            reduce
                                ? { opacity: 1 }
                                : { opacity: [0, 1, 1, 0], y: -16, scale: 1 }
                        }
                        exit={{ opacity: 0 }}
                        transition={
                            reduce ? { duration: 0.15 } : { duration: 0.9 }
                        }
                    >
                        -{damage.toLocaleString()}
                    </motion.span>
                ) : null}
            </AnimatePresence>
            <motion.div
                data-duel-health={side}
                className='relative h-6 w-full min-w-0 overflow-hidden rounded-full bg-zinc-200 sm:h-8 dark:bg-zinc-800'
                animate={
                    shaking ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }
                }
                transition={
                    reduce
                        ? { duration: 0.15 }
                        : { duration: shaking ? 0.55 : 0.2 }
                }
            >
                <motion.div
                    className={`absolute top-0 bottom-0 ${ghost}`}
                    style={{ [side === 'left' ? 'left' : 'right']: 0 }}
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={
                        reduce
                            ? { duration: 0.15 }
                            : { duration: 0.55, delay: 0.35 }
                    }
                />
                <motion.div
                    className={`absolute top-0 bottom-0 ${fill}`}
                    style={{ [side === 'left' ? 'left' : 'right']: 0 }}
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={
                        reduce
                            ? { duration: 0.15 }
                            : { type: 'spring', stiffness: 120, damping: 20 }
                    }
                />
                {burst > 0 && !reduce ? (
                    <motion.div
                        key={burst}
                        className='absolute inset-0 bg-red-400'
                        initial={{ opacity: 0.7 }}
                        animate={{ opacity: 0 }}
                        transition={{ duration: 0.45 }}
                    />
                ) : null}
            </motion.div>
            <motion.span className='pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-1 text-[11px] leading-none font-bold whitespace-nowrap text-zinc-950 tabular-nums [text-shadow:0_0_3px_rgba(255,255,255,0.9)] sm:text-xs dark:text-white dark:[text-shadow:0_0_3px_rgba(0,0,0,0.9)]'>
                {text}
            </motion.span>
        </div>
    )
}
