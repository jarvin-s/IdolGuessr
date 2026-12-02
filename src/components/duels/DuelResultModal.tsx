'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import Confetti from 'react-confetti'
import SeatBadge from '@/components/duels/SeatBadge'
import type { DuelPlayer, DuelPlayerStats } from '@/lib/duels/types'

export default function DuelResultModal({
    winnerTeam,
    myTeam,
    players,
    teamHp,
    selfId,
    stats,
    onRematch,
    onHome,
    abandoned = false,
}: {
    winnerTeam: 1 | 2 | null
    myTeam: 1 | 2
    players: DuelPlayer[]
    teamHp: [number, number]
    selfId: string
    stats?: Record<string, DuelPlayerStats> | null
    onRematch?: () => void
    onHome: () => void
    abandoned?: boolean
}) {
    const reduce = useReducedMotion()
    const victory = winnerTeam === myTeam
    const title = abandoned ? 'Abandoned' : victory ? 'Victory' : 'Defeat'
    const loading = stats == null
    const [size, setSize] = useState({ width: 0, height: 0 })
    useEffect(() => {
        const update = () => setSize({ width: window.innerWidth, height: window.innerHeight })
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])
    const letters = title.split('')
    const sections = useMemo(() => boardSections(players, stats, selfId, winnerTeam, myTeam), [
        players,
        stats,
        selfId,
        winnerTeam,
        myTeam,
    ])

    return (
        <div className='absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-4'>
            {victory && size.width > 0 ? (
                <div className='pointer-events-none fixed inset-0 z-60'>
                    <Confetti width={size.width} height={size.height} recycle={false} numberOfPieces={220} />
                </div>
            ) : null}
            <motion.div
                initial={reduce ? { opacity: 0 } : { scale: 0.85, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 180, damping: 18 }}
                className='max-h-full w-full max-w-sm overflow-y-auto rounded-md bg-white p-4 text-center sm:p-6 dark:bg-zinc-900'
            >
                <h2 className='text-3xl font-bold uppercase sm:text-4xl'>
                    {victory && !reduce
                        ? letters.map((letter, index) => (
                              <motion.span
                                  key={`${letter}-${index}`}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: index * 0.04 }}
                              >
                                  {letter}
                              </motion.span>
                          ))
                        : title}
                </h2>
                <p className='mt-3 text-sm text-zinc-500'>
                    Final HP {teamHp[0].toLocaleString()} - {teamHp[1].toLocaleString()}
                </p>
                <div className='mt-4 space-y-3 text-left'>
                    {sections.map((section) => (
                        <section key={section.team}>
                            <p className='mb-1 text-[10px] font-bold tracking-[0.18em] text-zinc-400 uppercase'>
                                Team {section.team}
                                {section.team === winnerTeam && !abandoned ? ' · Winner' : ''}
                            </p>
                            <ul>
                                {section.rows.map((row) => (
                                    <motion.li
                                        key={row.id}
                                        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                            delay: reduce ? 0 : row.delay,
                                            duration: reduce ? 0.15 : 0.25,
                                        }}
                                        className='flex items-center justify-between gap-3 border-b border-zinc-100 py-1.5 last:border-0 dark:border-zinc-800'
                                    >
                                        <span className='flex min-w-0 items-center gap-1.5'>
                                            <span className='truncate text-sm font-bold'>{row.nickname}</span>
                                            {row.me ? <SeatBadge kind='you' /> : null}
                                        </span>
                                        <span className='shrink-0 text-right text-xs leading-tight text-zinc-500 tabular-nums'>
                                            <span className='block'>
                                                {loading ? '—' : `${row.correct} correct`}
                                            </span>
                                            <span className='block'>
                                                {loading || row.avg == null ? '—' : `${row.avg.toFixed(1)}s avg`}
                                            </span>
                                        </span>
                                    </motion.li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
                <div className='mt-5 flex flex-col gap-3'>
                    {onRematch ? (
                        <button type='button' onClick={onRematch} className={primaryButton}>
                            Back to lobby
                        </button>
                    ) : null}
                    <button type='button' onClick={onHome} className={onRematch ? secondaryButton : primaryButton}>
                        Back to Duels
                    </button>
                </div>
            </motion.div>
        </div>
    )
}

function boardSections(
    players: DuelPlayer[],
    stats: Record<string, DuelPlayerStats> | null | undefined,
    selfId: string,
    winnerTeam: 1 | 2 | null,
    myTeam: 1 | 2
) {
    const first = winnerTeam ?? myTeam
    const order: Array<1 | 2> = [first, first === 1 ? 2 : 1]
    let delayIndex = 0
    return order
        .map((team) => ({
            team,
            rows: players
                .filter((player) => player.team === team)
                .map((player) => {
                    const stat = stats?.[player.user_id]
                    return {
                        id: player.user_id,
                        nickname: player.nickname,
                        me: player.user_id === selfId,
                        correct: stat?.correct ?? 0,
                        avg: stat?.avg_seconds == null ? null : Number(stat.avg_seconds),
                    }
                })
                .toSorted((a, b) => {
                    if (b.correct !== a.correct) return b.correct - a.correct
                    if (a.avg == null && b.avg == null) return 0
                    if (a.avg == null) return 1
                    if (b.avg == null) return -1
                    return a.avg - b.avg
                })
                .map((row) => {
                    const delay = delayIndex * 0.05
                    delayIndex += 1
                    return { ...row, delay }
                }),
        }))
        .filter((section) => section.rows.length > 0)
}

const primaryButton =
    'w-full cursor-pointer rounded-full bg-pink-500 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-600'
const secondaryButton =
    'w-full cursor-pointer rounded-full border-2 border-pink-500 px-4 py-1.5 font-semibold text-pink-600 transition-colors hover:bg-pink-500/10 dark:text-pink-400'
