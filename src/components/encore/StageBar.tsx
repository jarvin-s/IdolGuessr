'use client'

import { motion, useAnimationFrame, useMotionValue, useTransform } from 'motion/react'
import { ENCORE_STAGES, ENCORE_STAGE_LABELS, type EncoreStageStatus } from '@/lib/encore'
import type { PlaybackPosition } from '@/lib/audio/clipEngine'

// Log-scale cumulative widths (0.1s is a sliver, 15s fills the bar).
const LOG_MIN = Math.log(0.05)
const LOG_MAX = Math.log(15)

function logFraction(seconds: number): number {
    if (seconds <= 0) return 0
    const clamped = Math.max(0.05, Math.min(15, seconds))
    return (Math.log(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN)
}

const STAGE_EDGES = ENCORE_STAGES.map((sec) => logFraction(sec))

export interface StageBarProps {
    stage: number
    statuses: readonly EncoreStageStatus[]
    playing: boolean
    getPosition: () => PlaybackPosition | null
}

export default function StageBar({
    stage,
    statuses,
    playing,
    getPosition,
}: StageBarProps) {
    const progressPct = useMotionValue(0)
    const widthTransform = useTransform(progressPct, (v) => `${v}%`)

    const unlockedFraction = STAGE_EDGES[Math.min(Math.max(stage, 1), 5) - 1]
    const unlockedPct = unlockedFraction * 100

    useAnimationFrame(() => {
        if (!playing) {
            progressPct.set(0)
            return
        }
        const pos = getPosition()
        if (!pos || pos.duration <= 0) {
            progressPct.set(0)
            return
        }
        const frac = logFraction(Math.min(pos.elapsed, pos.duration))
        progressPct.set(Math.min(unlockedPct, frac * 100))
    })

    return (
        <div className='w-full'>
            <div className='relative h-4 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800'>
                {/* Unlocked window */}
                <motion.div
                    className='absolute inset-y-0 left-0 rounded-full bg-pink-200 dark:bg-pink-950/80'
                    initial={false}
                    animate={{ width: `${unlockedPct}%` }}
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                />

                {/* Real-time playback fill driven by motion value (zero React re-renders) */}
                <motion.div
                    className='absolute inset-y-0 left-0 rounded-full bg-pink-500'
                    style={{ width: widthTransform }}
                />

                {/* Stage dividers */}
                {STAGE_EDGES.slice(0, 4).map((edge, idx) => (
                    <div
                        key={ENCORE_STAGE_LABELS[idx]}
                        className='pointer-events-none absolute inset-y-0 w-0.5 bg-white/80 dark:bg-zinc-950/80'
                        style={{ left: `${edge * 100}%` }}
                    />
                ))}
            </div>

            <div className='mt-2 flex items-center justify-between gap-1 text-xs font-semibold'>
                {ENCORE_STAGE_LABELS.map((label, idx) => {
                    const num = idx + 1
                    const status = statuses[idx] ?? 'unused'
                    const isCurrent = num === stage && status === 'unused'
                    let pillClass =
                        'bg-gray-100 text-gray-500 dark:bg-zinc-800 dark:text-zinc-400'
                    if (status === 'correct') {
                        pillClass = 'bg-green-500 text-white'
                    } else if (status === 'wrong') {
                        pillClass = 'bg-red-500 text-white'
                    } else if (status === 'skip') {
                        pillClass = 'bg-zinc-500 text-white dark:bg-zinc-700'
                    } else if (isCurrent) {
                        pillClass = 'bg-pink-600 text-white shadow-sm'
                    }
                    return (
                        <span
                            key={label}
                            className={`flex-1 rounded-full py-1 text-center tabular-nums transition-colors ${pillClass}`}
                        >
                            {label}
                        </span>
                    )
                })}
            </div>
        </div>
    )
}
