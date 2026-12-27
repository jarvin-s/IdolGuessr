'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import Confetti from 'react-confetti'
import SeatBadge from '@/components/duels/SeatBadge'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'
import RankedResult from '@/components/ranked/RankedResult'
import PinkButton from '@/components/ui/PinkButton'
import type { DuelPlayer, DuelPlayerStats } from '@/lib/duels/types'
import type { RankedResult as RankedChange } from '@/lib/ranked/types'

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
    ranked = null,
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
    ranked?: RankedChange | null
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
        <main className='mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-12'>
            {victory && size.width > 0 ? (
                <div className='pointer-events-none fixed inset-0 z-60'>
                    <Confetti width={size.width} height={size.height} recycle={false} numberOfPieces={220} />
                </div>
            ) : null}
            <motion.div
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
                transition={reduce ? { duration: 0.15 } : { duration: 0.35 }}
                className='flex flex-1 flex-col items-center justify-center text-center'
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
                <div
                    className={`mt-8 grid w-full gap-4 text-left ${
                        sections.length > 1 ? 'sm:grid-cols-2' : 'mx-auto max-w-md'
                    }`}
                >
                    {sections.map((section) => (
                        <section
                            key={section.team}
                            className='rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800'
                        >
                            <p className='mb-2 text-[10px] font-bold tracking-[0.18em] text-zinc-400 uppercase'>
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
                                            <PlayerProfileLink
                                                userId={row.id}
                                                enabled={row.publicProfile}
                                                nickname={row.nickname}
                                                avatarUrl={row.avatar_url}
                                                className='min-w-0'
                                            >
                                                <span className='truncate text-sm font-bold'>{row.nickname}</span>
                                            </PlayerProfileLink>
                                            {row.me ? <SeatBadge kind='you' /> : null}
                                        </span>
                                        <span className='shrink-0 text-right text-xs leading-tight text-zinc-500 tabular-nums'>
                                            <span className='block'>
                                                {loading ? '-' : `${row.correct} correct`}
                                            </span>
                                            <span className='block'>
                                                {loading || row.avg == null ? '-' : `${row.avg.toFixed(1)}s avg`}
                                            </span>
                                        </span>
                                    </motion.li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
                {ranked ? (
                    <div className='w-full max-w-md'>
                        <RankedResult result={ranked} />
                    </div>
                ) : null}
                <div className='mt-8 flex w-full max-w-md flex-col gap-3'>
                    {onRematch ? (
                        <PinkButton onClick={onRematch} className='w-full'>
                            Play again
                        </PinkButton>
                    ) : null}
                    {onRematch ? (
                        <PinkButton
                            onClick={onHome}
                            className='w-full border-2 border-pink-700 bg-transparent! text-pink-700! hover:bg-pink-700/10! hover:text-pink-700!'
                        >
                            Back to main menu
                        </PinkButton>
                    ) : (
                        <PinkButton onClick={onHome} className='w-full'>
                            Back to main menu
                        </PinkButton>
                    )}
                </div>
            </motion.div>
        </main>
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
                        avatar_url: player.avatar_url,
                        publicProfile: Boolean(player.has_public_profile),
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
