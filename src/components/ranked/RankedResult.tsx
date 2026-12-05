'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import RatingDisplay from '@/components/ranked/RatingDisplay'
import { formatDelta } from '@/lib/ranked/format'
import type { RankedResult as RankedChange } from '@/lib/ranked/types'

export default function RankedResult({ result }: { result: RankedChange }) {
    const reduce = useReducedMotion()
    const [shown, setShown] = useState(reduce ? result.delta : 0)
    const settled = shown === result.delta

    useEffect(() => {
        if (reduce) {
            setShown(result.delta)
            return
        }
        const start = performance.now()
        const duration = 700
        let frame = 0
        const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / duration)
            setShown(Math.round(result.delta * progress))
            if (progress < 1) frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [reduce, result.delta])

    return (
        <div className='mt-4 rounded-lg bg-gray-50 px-3 py-3 dark:bg-zinc-800'>
            <p className='text-2xl font-bold tabular-nums'>{formatDelta(shown)}</p>
            {settled ? (
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className='mt-2 flex justify-center'
                >
                    <RatingDisplay
                        rating={result.rating}
                        gamesPlayed={result.games_played}
                        size='lg'
                    />
                </motion.div>
            ) : null}
        </div>
    )
}
