'use client'

import { motion, useReducedMotion } from 'motion/react'
import DuelRoundImage from '@/components/duels/DuelRoundImage'
import { formatMultiplier } from '@/components/duels/MultiplierBadge'
import { MAX_GUESSES } from '@/lib/duels/constants'
import type { DuelPlayer, DuelRoundResult } from '@/lib/duels/types'
import type { ImageMode } from '@/utils/difficulty'

export default function RoundResultOverlay({
    result,
    players,
    myTeam,
    imageMode,
}: {
    result: DuelRoundResult
    players: DuelPlayer[]
    myTeam: 1 | 2
    imageMode: ImageMode
}) {
    const reduce = useReducedMotion()
    const best = (team: 1 | 2) => {
        const members = players.filter((player) => player.team === team)
        const score = result.team_scores[team - 1]
        const scorer = members.find((player) => result.player_scores[player.user_id] === score)
        return { score, name: scorer?.nickname ?? 'Team' }
    }
    const left = best(myTeam)
    const right = best(myTeam === 1 ? 2 : 1)
    const damagedIsMine = result.damaged_team === myTeam
    const multiplier = Number(result.multiplier) || 1
    const idol = result.idol

    return (
        <motion.div
            className='absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
        >
            <motion.div
                initial={reduce ? { opacity: 0 } : { y: 16, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
                className='w-full max-w-sm rounded-md bg-white p-4 text-center dark:bg-zinc-900'
            >
                {idol?.img_bucket ? (
                    <DuelRoundImage
                        idol={idol}
                        imageMode={imageMode}
                        guessesUsed={0}
                        maxGuesses={MAX_GUESSES}
                        revealed
                    />
                ) : null}
                <p className='mt-3 text-2xl font-bold tracking-wide uppercase'>{result.answer}</p>
                <div className='mt-3 grid grid-cols-2 gap-3 text-sm'>
                    <p>
                        <span className='block font-bold'>{left.score}</span>
                        {left.name}
                    </p>
                    <p>
                        <span className='block font-bold'>{right.score}</span>
                        {right.name}
                    </p>
                </div>
                {result.damage > 0 && result.damaged_team ? (
                    <motion.p
                        className='mt-3 flex flex-wrap items-center justify-center gap-2 text-4xl font-black text-red-500'
                        initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0, x: 0, y: 0 }}
                        animate={
                            reduce
                                ? { opacity: 1, x: 0, y: 0 }
                                : {
                                      scale: 1,
                                      opacity: [0, 1, 1, 0],
                                      x: damagedIsMine ? -90 : 90,
                                      y: -120,
                                  }
                        }
                        transition={
                            reduce
                                ? { duration: 0.15 }
                                : { duration: 1.3, times: [0, 0.18, 0.55, 1] }
                        }
                    >
                        <span>-{result.damage.toLocaleString()}</span>
                        {multiplier > 1 ? (
                            <span className='rounded-full bg-amber-300 px-2.5 py-1 text-2xl font-black text-amber-950'>
                                {formatMultiplier(multiplier)}
                            </span>
                        ) : null}
                    </motion.p>
                ) : (
                    <p className='mt-3 text-sm text-zinc-500'>No damage</p>
                )}
            </motion.div>
        </motion.div>
    )
}
