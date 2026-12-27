'use client'

import { useEffect, useMemo, useState } from 'react'
import Confetti from 'react-confetti'
import { motion, useReducedMotion, type Variants } from 'motion/react'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'
import SeatBadge from '@/components/duels/SeatBadge'
import TruncatedName from '@/components/duels/TruncatedName'
import { partyModeLabel } from '@/components/duels/PartyGetReady'
import RankedResult from '@/components/ranked/RankedResult'
import PinkButton from '@/components/ui/PinkButton'
import type { DuelConfig, DuelPlayer, DuelPlayerStats } from '@/lib/duels/types'
import type { RankedResult as RankedChange } from '@/lib/ranked/types'
import { maleoTrials, proximaNovaBold } from '@/components/leaderboard/fonts'

const SCREEN_EASE = [0.22, 1, 0.36, 1] as const

function screenVariants(reduce: boolean | null): Variants {
    if (reduce) {
        return {
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { duration: 0.18 } },
            exit: { opacity: 0, transition: { duration: 0.16 } },
        }
    }
    return {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                duration: 0.38,
                ease: SCREEN_EASE,
                staggerChildren: 0.06,
                delayChildren: 0.02,
            },
        },
        exit: {
            opacity: 0,
            transition: {
                duration: 0.38,
                ease: 'easeInOut' as const,
                staggerChildren: 0.02,
                staggerDirection: -1,
            },
        },
    }
}

function itemVariants(reduce: boolean | null): Variants {
    if (reduce) {
        return {
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { duration: 0.18 } },
            exit: { opacity: 0, transition: { duration: 0.14 } },
        }
    }
    return {
        hidden: { opacity: 0, y: 18 },
        show: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.42, ease: SCREEN_EASE },
        },
        exit: {
            opacity: 0,
            y: 10,
            transition: { duration: 0.26, ease: SCREEN_EASE },
        },
    }
}

function teamVariants(
    reduce: boolean | null,
    from: 'left' | 'right'
): Variants {
    if (reduce) return itemVariants(reduce)
    const x = from === 'left' ? -28 : 28
    return {
        hidden: { opacity: 0, x },
        show: {
            opacity: 1,
            x: 0,
            transition: { duration: 0.46, ease: SCREEN_EASE },
        },
        exit: {
            opacity: 0,
            x: x / 2,
            transition: { duration: 0.28, ease: SCREEN_EASE },
        },
    }
}

export default function DuelResultModal({
    winnerTeam,
    myTeam,
    players,
    teamHp,
    selfId,
    hostId,
    config,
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
    hostId?: string
    config: DuelConfig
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
    const item = itemVariants(reduce)
    const [size, setSize] = useState({ width: 0, height: 0 })
    useEffect(() => {
        const update = () =>
            setSize({ width: window.innerWidth, height: window.innerHeight })
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])
    const sections = useMemo(
        () => boardSections(players, stats, selfId),
        [players, stats, selfId]
    )
    const teamOne = sections.find((section) => section.team === 1)
    const teamTwo = sections.find((section) => section.team === 2)

    return (
        <motion.main
            variants={screenVariants(reduce)}
            initial='hidden'
            animate='show'
            exit='exit'
            className='fixed inset-0 z-[600] flex min-h-dvh flex-col items-center justify-center overflow-x-hidden overflow-y-auto bg-[#161616] text-white'
        >
            {victory && !abandoned && size.width > 0 ? (
                <div className='pointer-events-none fixed inset-0 z-[610]'>
                    <Confetti
                        width={size.width}
                        height={size.height}
                        recycle={false}
                        numberOfPieces={220}
                    />
                </div>
            ) : null}
            <motion.div
                variants={{
                    hidden: {},
                    show: {
                        transition: {
                            staggerChildren: reduce ? 0 : 0.07,
                        },
                    },
                    exit: {
                        transition: {
                            staggerChildren: 0,
                        },
                    },
                }}
                className='mx-auto my-auto flex w-full max-w-6xl flex-col px-4 py-5 sm:px-6 sm:py-7'
            >
                <motion.p variants={item} className='flex justify-center'>
                    <span className='rounded-full bg-white/10 px-3.5 py-1.5 text-center text-xs font-semibold tracking-[0.16em] text-white uppercase sm:text-sm'>
                        {partyModeLabel(config)}
                    </span>
                </motion.p>
                <motion.div
                    variants={item}
                    className='flex w-full items-center justify-center sm:min-h-[7.5rem]'
                >
                    <h1
                        className={`${maleoTrials.className} mt-4 w-full text-center text-[4.4rem] leading-[0.82] tracking-tight uppercase sm:mt-5 sm:text-[7.5rem] ${
                            victory && !abandoned
                                ? 'text-pink-600'
                                : 'text-white'
                        }`}
                    >
                        {title}
                    </h1>
                </motion.div>

                <motion.div
                    variants={{
                        hidden: {},
                        show: {
                            transition: {
                                staggerChildren: reduce ? 0 : 0.08,
                            },
                        },
                        exit: {
                            transition: {
                                staggerChildren: 0,
                            },
                        },
                    }}
                    className='relative mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-0'
                >
                    <motion.div variants={teamVariants(reduce, 'left')}>
                        <ResultTeamPanel
                            team={1}
                            mine={myTeam === 1}
                            winner={!abandoned && winnerTeam === 1}
                            hp={teamHp[0]}
                            rows={teamOne?.rows ?? []}
                            selfId={selfId}
                            hostId={hostId}
                            loading={loading}
                        />
                    </motion.div>
                    <motion.div variants={teamVariants(reduce, 'right')}>
                        <ResultTeamPanel
                            team={2}
                            mine={myTeam === 2}
                            winner={!abandoned && winnerTeam === 2}
                            hp={teamHp[1]}
                            rows={teamTwo?.rows ?? []}
                            selfId={selfId}
                            hostId={hostId}
                            loading={loading}
                        />
                    </motion.div>
                    <motion.div
                        variants={
                            reduce
                                ? item
                                : {
                                      hidden: { opacity: 0, scale: 0.72 },
                                      show: {
                                          opacity: 1,
                                          scale: 1,
                                          transition: {
                                              duration: 0.4,
                                              ease: SCREEN_EASE,
                                          },
                                      },
                                      exit: {
                                          opacity: 0,
                                          scale: 0.86,
                                          transition: {
                                              duration: 0.2,
                                              ease: SCREEN_EASE,
                                          },
                                      },
                                  }
                        }
                        className='pointer-events-none absolute top-1/2 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 sm:block'
                    >
                        <span
                            className={`${maleoTrials.className} text-7xl tracking-wide uppercase [-webkit-text-stroke:3px_black] [paint-order:stroke_fill]`}
                        >
                            VS
                        </span>
                    </motion.div>
                </motion.div>

                {ranked ? (
                    <motion.div
                        variants={item}
                        className='mx-auto mt-6 w-full max-w-md text-center text-white'
                    >
                        <RankedResult result={ranked} />
                    </motion.div>
                ) : null}

                <motion.div
                    variants={item}
                    className='mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-3 sm:mt-8'
                >
                    {onRematch ? (
                        <PinkButton onClick={onRematch} className='w-[200px]'>
                            Play again
                        </PinkButton>
                    ) : null}
                    {onRematch ? (
                        <PinkButton
                            onClick={onHome}
                            className='w-[200px] border-2 border-pink-700 bg-transparent! text-pink-700! hover:bg-pink-700/10! hover:text-pink-700!'
                        >
                            Back to main menu
                        </PinkButton>
                    ) : (
                        <PinkButton onClick={onHome} className='w-[200px]'>
                            Back to main menu
                        </PinkButton>
                    )}
                </motion.div>
            </motion.div>
        </motion.main>
    )
}

function ResultTeamPanel({
    team,
    mine,
    winner,
    rows,
    selfId,
    hostId,
    loading,
}: {
    team: 1 | 2
    mine: boolean
    winner: boolean
    hp: number
    rows: ResultRow[]
    selfId: string
    hostId?: string
    loading: boolean
}) {
    return (
        <section
            className={`flex min-h-[16rem] flex-col px-4 py-4 sm:min-h-[22rem] sm:px-6 sm:py-5 ${
                mine ? 'bg-[#d4146a]' : 'bg-[#222222]'
            }`}
        >
            <div className='flex items-start justify-between gap-3'>
                <h2
                    className={`${proximaNovaBold.className} text-2xl tracking-wide uppercase sm:text-3xl`}
                >
                    Team {team}
                </h2>
                <p className='pt-1 text-[10px] font-bold tracking-[0.16em] text-white/80 uppercase sm:text-xs'>
                    {winner ? 'Winner' : mine ? 'Your team' : 'Enemy team'}
                </p>
            </div>
            <ul className='mt-6 flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-5 sm:mt-8'>
                {rows.map((row) => (
                    <li key={row.id}>
                        <ResultPlayer
                            row={row}
                            self={row.id === selfId}
                            host={row.id === hostId}
                            loading={loading}
                        />
                    </li>
                ))}
            </ul>
        </section>
    )
}

function ResultPlayer({
    row,
    self,
    host,
    loading,
}: {
    row: ResultRow
    self: boolean
    host: boolean
    loading: boolean
}) {
    return (
        <PlayerProfileLink
            userId={row.id}
            enabled={row.publicProfile}
            nickname={row.nickname}
            avatarUrl={row.avatar_url}
            newTab
            className='flex w-max max-w-full flex-col items-center text-center'
        >
            <span className='relative'>
                {row.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={row.avatar_url}
                        alt=''
                        referrerPolicy='no-referrer'
                        className='size-[4.5rem] rounded-full object-cover ring-2 ring-white/80 sm:size-20'
                    />
                ) : (
                    <span className='flex size-[4.5rem] items-center justify-center rounded-full bg-black/25 text-2xl font-bold ring-2 ring-[#ff4fa3] sm:size-20'>
                        {row.nickname.slice(0, 1).toUpperCase()}
                    </span>
                )}
            </span>
            <span className='mt-2 flex max-w-full items-center justify-center gap-1 whitespace-nowrap'>
                <TruncatedName
                    name={row.nickname}
                    className='max-w-[6.5rem] truncate text-sm font-bold'
                />
                {host ? (
                    <span className='rounded-sm bg-amber-400 px-1 py-0.5 text-[10px] font-bold tracking-wide text-zinc-950'>
                        HOST
                    </span>
                ) : null}
                {self ? <SeatBadge kind='you' compact /> : null}
            </span>
            <span className='mt-1 text-[11px] font-semibold text-white/80'>
                {loading ? (
                    '-'
                ) : (
                    <>
                        <span className='block'>{row.correct} correct</span>
                        <span className='block'>
                            {row.avg == null
                                ? '-'
                                : `${row.avg.toFixed(1)}s avg`}
                        </span>
                    </>
                )}
            </span>
        </PlayerProfileLink>
    )
}

type ResultRow = {
    id: string
    nickname: string
    avatar_url: string | null
    publicProfile: boolean
    me: boolean
    correct: number
    avg: number | null
}

function boardSections(
    players: DuelPlayer[],
    stats: Record<string, DuelPlayerStats> | null | undefined,
    selfId: string
) {
    return ([1, 2] as const).map((team) => ({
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
                    avg:
                        stat?.avg_seconds == null
                            ? null
                            : Number(stat.avg_seconds),
                }
            })
            .toSorted((a, b) => {
                if (b.correct !== a.correct) return b.correct - a.correct
                if (a.avg == null && b.avg == null) return 0
                if (a.avg == null) return 1
                if (b.avg == null) return -1
                return a.avg - b.avg
            }),
    }))
}
