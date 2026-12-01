'use client'

import { useState } from 'react'
import HealthBar from '@/components/duels/HealthBar'
import RoundResultOverlay from '@/components/duels/RoundResultOverlay'
import { START_HP } from '@/lib/duels/constants'
import type { DuelPlayer, DuelRoundResult } from '@/lib/duels/types'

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
        answer: 'Round result',
        team_scores: [leftScore, rightScore],
        player_scores: { a: leftScore, b: rightScore },
        damage,
        damaged_team: damaged,
        team_hp: next,
        multiplier: 1,
        idol: null,
    }
}

const PLAYERS: DuelPlayer[] = [
    { user_id: 'a', team: 1, nickname: 'Player 1', avatar_url: null, left: false },
    { user_id: 'b', team: 2, nickname: 'Player 2', avatar_url: null, left: false },
]

export default function DuelPreviewPage() {
    const [hp, setHp] = useState<[number, number]>([START_HP, START_HP])
    const [shown, setShown] = useState<[number, number]>([START_HP, START_HP])
    const [result, setResult] = useState(() => roundFrom(3885, 4575, [START_HP, START_HP], 1))
    const [hitting, setHitting] = useState<1 | 2 | null>(null)
    const [replay, setReplay] = useState(0)

    const knockedOut = shown[0] <= 0 || shown[1] <= 0

    const play = (next: DuelRoundResult, from: [number, number]) => {
        setHp(from)
        setShown(from)
        setHitting(null)
        setResult(next)
        setReplay((key) => key + 1)
    }

    return (
        <main className='flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-100 p-4 dark:bg-zinc-950'>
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
                <div className='relative mt-6 h-72'>
                    <RoundResultOverlay
                        key={replay}
                        result={result}
                        players={PLAYERS}
                        myTeam={1}
                        imageMode='pixelated'
                        onDamageApplied={() => {
                            setShown(result.team_hp)
                            setHitting(result.damaged_team)
                            window.setTimeout(() => setHitting(null), 600)
                        }}
                    />
                </div>
            </div>
            <div className='flex gap-3'>
                <button
                    type='button'
                    onClick={() => play(roundFrom(result.team_scores[0], result.team_scores[1], hp, result.round_no), hp)}
                    className='cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm font-bold hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                >
                    Replay
                </button>
                {knockedOut ? (
                    <button
                        type='button'
                        onClick={() => play(roundFrom(randomScore(), randomScore(), [START_HP, START_HP], 1), [START_HP, START_HP])}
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
