'use client'

import { forwardRef, useLayoutEffect, useRef } from 'react'
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    type Variants,
} from 'motion/react'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'
import SeatBadge from '@/components/duels/SeatBadge'
import StatusMark from '@/components/duels/StatusMark'
import TruncatedName from '@/components/duels/TruncatedName'
import { COUNTDOWN_SECONDS } from '@/lib/duels/constants'
import { IMAGE_MODE_LABELS } from '@/utils/difficulty'
import type { DuelConfig, DuelPlayer } from '@/lib/duels/types'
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

const MODE_LABELS = {
    visual: 'Visual',
    classic: 'Classic',
    unshuffled: 'Unshuffled',
    encore: 'Encore',
} as const

export function partyModeLabel(config: DuelConfig) {
    if (config.game_mode === 'visual') {
        return `${MODE_LABELS.visual} ${IMAGE_MODE_LABELS[config.image_mode].toLowerCase()}`
    }
    return MODE_LABELS[config.game_mode]
}

export function partyCountdownLabel(
    secondsUntilStart: number,
    counting: boolean,
    showGo: boolean
) {
    if (showGo) return 'GO!'
    if (!counting || secondsUntilStart <= 0) return null
    if (secondsUntilStart <= 0.35) return 'GO!'
    return String(
        Math.max(1, Math.ceil(Math.min(secondsUntilStart, COUNTDOWN_SECONDS)))
    )
}

const PartyGetReady = forwardRef<
    HTMLElement,
    {
        players: DuelPlayer[]
        myTeam: 1 | 2
        selfId: string
        hostId?: string
        config: DuelConfig
        countdown: string | null
        onForfeit: () => void
    }
>(function PartyGetReady(
    { players, myTeam, selfId, hostId, config, countdown },
    ref
) {
    const reduce = useReducedMotion()
    const active = players.filter((player) => !player.left)
    const teamOne = active.filter((player) => player.team === 1)
    const teamTwo = active.filter((player) => player.team === 2)
    const item = itemVariants(reduce)
    const teamOnePanelRef = useRef<HTMLDivElement>(null)
    const teamTwoPanelRef = useRef<HTMLDivElement>(null)

    useLayoutEffect(() => {
        const left = teamOnePanelRef.current
        const right = teamTwoPanelRef.current
        if (!left || !right) return

        let lastHeight = ''
        const measure = (panel: HTMLDivElement) => {
            const previous = panel.style.minHeight
            panel.style.minHeight = ''
            const height = panel.offsetHeight
            panel.style.minHeight = previous
            return height
        }
        const sync = () => {
            const height = `${Math.max(measure(left), measure(right))}px`
            if (
                height === lastHeight &&
                left.style.minHeight === height &&
                right.style.minHeight === height
            ) {
                return
            }
            lastHeight = height
            left.style.minHeight = height
            right.style.minHeight = height
        }

        sync()
        const observer = new ResizeObserver(sync)
        observer.observe(left)
        observer.observe(right)
        if (left.firstElementChild) observer.observe(left.firstElementChild)
        if (right.firstElementChild) observer.observe(right.firstElementChild)
        window.addEventListener('resize', sync)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', sync)
            left.style.minHeight = ''
            right.style.minHeight = ''
        }
    }, [teamOne.length, teamTwo.length])

    return (
        <motion.main
            ref={ref}
            variants={screenVariants(reduce)}
            initial='hidden'
            animate='show'
            exit='exit'
            className='fixed inset-0 z-[600] flex min-h-dvh flex-col items-center justify-center overflow-x-hidden overflow-y-auto bg-[#161616] text-white'
        >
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
                    aria-live='polite'
                >
                    <AnimatePresence mode='wait'>
                        {countdown ? (
                            <motion.h1
                                key={countdown}
                                initial={
                                    reduce
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 1.35 }
                                }
                                animate={{ opacity: 1, scale: 1 }}
                                exit={
                                    reduce
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 0.7 }
                                }
                                transition={{ duration: 0.22 }}
                                className={`${maleoTrials.className} mt-4 w-full text-center text-[4.4rem] leading-[0.82] tracking-tight text-pink-600 uppercase sm:mt-5 sm:text-[7.5rem]`}
                            >
                                {countdown}
                            </motion.h1>
                        ) : (
                            <motion.h1
                                key='ready'
                                initial={false}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={
                                    reduce
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 0.92 }
                                }
                                transition={{ duration: 0.22 }}
                                className={`${maleoTrials.className} mt-4 w-full text-center text-[4.4rem] leading-[0.82] tracking-tight text-white uppercase sm:mt-5 sm:text-[7.5rem]`}
                            >
                                Get Ready
                            </motion.h1>
                        )}
                    </AnimatePresence>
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
                    className='mt-6 flex flex-col sm:mt-8'
                >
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
                        className='relative grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 sm:gap-0'
                    >
                        <motion.div
                            ref={teamOnePanelRef}
                            variants={teamVariants(reduce, 'left')}
                            className='flex h-full'
                        >
                            <TeamPanel
                                team={1}
                                players={teamOne}
                                mine={myTeam === 1}
                                selfId={selfId}
                                hostId={hostId}
                            />
                        </motion.div>
                        <motion.div
                            ref={teamTwoPanelRef}
                            variants={teamVariants(reduce, 'right')}
                            className='flex h-full'
                        >
                            <TeamPanel
                                team={2}
                                players={teamTwo}
                                mine={myTeam === 2}
                                selfId={selfId}
                                hostId={hostId}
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
                </motion.div>
            </motion.div>
        </motion.main>
    )
})

export default PartyGetReady

function TeamPanel({
    team,
    players,
    mine,
    selfId,
    hostId,
}: {
    team: 1 | 2
    players: DuelPlayer[]
    mine: boolean
    selfId: string
    hostId?: string
}) {
    return (
        <section
            className={`flex h-full min-h-[16rem] w-full flex-col px-4 py-4 sm:min-h-[22rem] sm:px-6 sm:py-5 ${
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
                    {mine ? 'Your team' : 'Enemy team'}
                </p>
            </div>
            <ul className='mt-6 flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-5 sm:mt-8'>
                {players.map((player) => (
                    <li key={player.user_id}>
                        <ReadyPlayer
                            player={player}
                            self={player.user_id === selfId}
                            host={player.user_id === hostId}
                        />
                    </li>
                ))}
            </ul>
        </section>
    )
}

function ReadyPlayer({
    player,
    self,
    host,
}: {
    player: DuelPlayer
    self: boolean
    host: boolean
}) {
    const ready = !!player.ready
    return (
        <PlayerProfileLink
            userId={player.user_id}
            enabled={Boolean(player.has_public_profile)}
            nickname={player.nickname}
            avatarUrl={player.avatar_url}
            newTab
            className='flex w-max max-w-full flex-col items-center text-center'
        >
            <span className='relative'>
                {player.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={player.avatar_url}
                        alt=''
                        referrerPolicy='no-referrer'
                        className='size-[4.5rem] rounded-full object-cover ring-2 ring-white/80 sm:size-20'
                    />
                ) : (
                    <span className='flex size-[4.5rem] items-center justify-center rounded-full bg-black/25 text-2xl font-bold ring-2 ring-[#ff4fa3] sm:size-20'>
                        {player.nickname.slice(0, 1).toUpperCase()}
                    </span>
                )}
                {ready ? (
                    <StatusMark
                        kind='correct'
                        className='absolute -right-0.5 -bottom-0.5'
                    />
                ) : null}
            </span>
            <span className='mt-2 flex max-w-full items-center justify-center gap-1 whitespace-nowrap'>
                <TruncatedName
                    name={player.nickname}
                    className='max-w-[6.5rem] truncate text-sm font-bold'
                />
                {host ? (
                    <span className='rounded-sm bg-amber-400 px-1 py-0.5 text-[10px] font-bold tracking-wide text-zinc-950'>
                        HOST
                    </span>
                ) : null}
                {self ? <SeatBadge kind='you' compact /> : null}
            </span>
            <span className='mt-1 flex items-center gap-1.5 text-[11px] font-semibold'>
                <span className={ready ? 'text-white' : 'text-white/60'}>
                    {ready ? 'Ready' : 'Loading'}
                </span>
            </span>
        </PlayerProfileLink>
    )
}
