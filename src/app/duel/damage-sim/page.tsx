'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import DuelRoundImage from '@/components/duels/DuelRoundImage'
import HealthBar from '@/components/duels/HealthBar'
import RoundResultOverlay, { type RoundResultVariant } from '@/components/duels/RoundResultOverlay'
import { INTERMISSION_SECONDS, START_HP } from '@/lib/duels/constants'
import type { DuelPlayer, DuelPublicIdol, DuelRoundResult } from '@/lib/duels/types'

const IDOL: DuelPublicIdol = {
    id: 945,
    group_type: '',
    img_bucket: 'S2FyaW5h-004',
    group_category: 'girl-group',
    base64_group: 'YWVzcGE',
    gen: 4,
    zoom_x: null,
    zoom_y: null,
}

const PLAYERS: DuelPlayer[] = [
    { user_id: 'a', team: 1, nickname: 'Player 1', avatar_url: null, left: false },
    { user_id: 'b', team: 2, nickname: 'Player 2', avatar_url: null, left: false },
]

const SCREEN_SECONDS: Record<RoundResultVariant, number> = {
    current: 5,
    slow: INTERMISSION_SECONDS,
}

function randomScore() {
    return Math.floor(Math.random() * 5001)
}

function roundFrom(leftScore: number, rightScore: number, hp: [number, number], roundNo: number): DuelRoundResult {
    const diff = leftScore - rightScore
    const damaged = diff === 0 ? null : diff < 0 ? 1 : 2
    const damage = Math.abs(diff)
    const next: [number, number] = [...hp]
    if (damaged) next[damaged - 1] = Math.max(0, next[damaged - 1] - damage)
    return {
        round_no: roundNo,
        answer: 'Karina',
        team_scores: [leftScore, rightScore],
        player_scores: { a: leftScore, b: rightScore },
        damage,
        damaged_team: damaged,
        team_hp: next,
        multiplier: roundNo > 3 ? 1 + 0.5 * (roundNo - 3) : 1,
        idol: IDOL,
    }
}

export default function DamageSimPage() {
    const [variant, setVariant] = useState<RoundResultVariant>('slow')
    const [hp, setHp] = useState<[number, number]>([START_HP, START_HP])
    const [shown, setShown] = useState<[number, number]>([START_HP, START_HP])
    const [result, setResult] = useState(() => roundFrom(3885, 4575, [START_HP, START_HP], 1))
    const [hitting, setHitting] = useState<1 | 2 | null>(null)
    const [replay, setReplay] = useState(0)
    const [open, setOpen] = useState(true)

    const seconds = SCREEN_SECONDS[variant]
    const knockedOut = shown[0] <= 0 || shown[1] <= 0

    useEffect(() => {
        if (!open) return
        const timer = window.setTimeout(() => setOpen(false), seconds * 1000)
        return () => window.clearTimeout(timer)
    }, [open, replay, seconds])

    const play = (next: DuelRoundResult, from: [number, number]) => {
        setHp(from)
        setShown(from)
        setHitting(null)
        setResult(next)
        setOpen(true)
        setReplay((key) => key + 1)
    }

    const replayRound = () =>
        play(roundFrom(result.team_scores[0], result.team_scores[1], hp, result.round_no), hp)

    return (
        <main className='flex min-h-screen flex-col items-center gap-5 bg-gray-100 p-4 dark:bg-zinc-950'>
            <div className='flex rounded-full bg-gray-200 p-1 text-sm font-bold dark:bg-zinc-800'>
                {(['current', 'slow'] as const).map((option) => (
                    <button
                        key={option}
                        type='button'
                        onClick={() => {
                            setVariant(option)
                            play(roundFrom(result.team_scores[0], result.team_scores[1], hp, result.round_no), hp)
                        }}
                        className={`cursor-pointer rounded-full px-4 py-1.5 ${
                            variant === option ? 'bg-pink-600 text-white' : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                    >
                        {option === 'current' ? `Current (${SCREEN_SECONDS.current}s)` : `New (${SCREEN_SECONDS.slow}s)`}
                    </button>
                ))}
            </div>

            <div className='w-full max-w-md'>
                <div className='grid grid-cols-2 gap-6'>
                    <div>
                        <HealthBar hp={shown[0]} side='left' shake={hitting === 1} />
                        <p className='mt-1 text-sm font-medium'>Player 1</p>
                    </div>
                    <div>
                        <HealthBar hp={shown[1]} side='right' shake={hitting === 2} />
                        <p className='mt-1 text-right text-sm font-medium'>Player 2</p>
                    </div>
                </div>

                <div className='relative mx-auto mt-4 aspect-square w-full max-w-[min(100%,calc(100svh-16rem))]'>
                    <DuelRoundImage idol={IDOL} imageMode='pixelated' guessesUsed={6} maxGuesses={6} revealed />
                    <AnimatePresence>
                        {open ? (
                            <RoundResultOverlay
                                key={replay}
                                result={result}
                                players={PLAYERS}
                                myTeam={1}
                                imageMode='pixelated'
                                variant={variant}
                                onDamageApplied={() => {
                                    setShown(result.team_hp)
                                    setHitting(result.damaged_team)
                                    window.setTimeout(() => setHitting(null), 600)
                                }}
                            />
                        ) : null}
                    </AnimatePresence>
                </div>

                <div className='mt-3 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800'>
                    {open ? (
                        <motion.div
                            key={replay}
                            className='h-full bg-pink-600'
                            initial={{ width: '100%' }}
                            animate={{ width: '0%' }}
                            transition={{ duration: seconds, ease: 'linear' }}
                        />
                    ) : null}
                </div>
                <p className='mt-1 text-center text-xs text-zinc-500'>
                    {open ? `Result screen closes after ${seconds}s` : 'Next round would start now'}
                </p>
            </div>

            <div className='flex gap-3'>
                <button
                    type='button'
                    onClick={replayRound}
                    className='cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm font-bold hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                >
                    Replay
                </button>
                {knockedOut ? (
                    <button
                        type='button'
                        onClick={() =>
                            play(roundFrom(randomScore(), randomScore(), [START_HP, START_HP], 1), [START_HP, START_HP])
                        }
                        className='cursor-pointer rounded-full bg-pink-600 px-4 py-2 text-sm font-bold text-white hover:bg-pink-700'
                    >
                        Restart
                    </button>
                ) : (
                    <button
                        type='button'
                        onClick={() =>
                            play(
                                roundFrom(randomScore(), randomScore(), result.team_hp, result.round_no + 1),
                                result.team_hp
                            )
                        }
                        className='cursor-pointer rounded-full bg-pink-600 px-4 py-2 text-sm font-bold text-white hover:bg-pink-700'
                    >
                        Next round
                    </button>
                )}
            </div>
        </main>
    )
}
