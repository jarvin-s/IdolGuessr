'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
    animate,
    motion,
    useMotionValue,
    useReducedMotion,
    useTransform,
    type AnimationPlaybackControls,
} from 'motion/react'
import DuelRoundImage from '@/components/duels/DuelRoundImage'
import { formatMultiplier } from '@/components/duels/MultiplierBadge'
import { MAX_GUESSES, MAX_SCORE } from '@/lib/duels/constants'
import type { DuelPlayer, DuelRoundResult } from '@/lib/duels/types'
import type { ImageMode } from '@/utils/difficulty'

const GHOST_OPACITY = 0.35

// A stroked outline miters on sharp corners, which leaves a spike on digits like 4.
function outlineShadow(radius: number) {
    const layers = [radius * 0.55, radius].flatMap((ring) =>
        Array.from({ length: 16 }, (_, step) => {
            const angle = (step / 16) * Math.PI * 2
            const x = (Math.cos(angle) * ring).toFixed(2)
            const y = (Math.sin(angle) * ring).toFixed(2)
            return `${x}px ${y}px 0 #fff`
        })
    )
    return layers.join(', ')
}

const PINK_OUTLINE = outlineShadow(3.25)

export type RoundResultVariant = 'current' | 'slow'

const VARIANTS = {
    current: {
        pace: 1,
        image: 'max-w-36 sm:max-w-48',
        damage: 'text-4xl text-red-500',
        score: '',
    },
    slow: {
        pace: 1.4,
        image: 'max-w-52 sm:max-w-72',
        score: 'text-pink-500',
        damage: 'text-3xl text-pink-500',
    },
} as const

export default function RoundResultOverlay({
    result,
    players,
    myTeam,
    imageMode,
    onDamageApplied,
    variant = 'current',
}: {
    result: DuelRoundResult
    players: DuelPlayer[]
    myTeam: 1 | 2
    imageMode: ImageMode
    onDamageApplied?: () => void
    variant?: RoundResultVariant
}) {
    const reduce = useReducedMotion()
    const look = VARIANTS[variant]
    const pace = look.pace
    const best = (team: 1 | 2) => {
        const members = players.filter((player) => player.team === team)
        const score = result.team_scores[team - 1]
        const scorer = members.find((player) => result.player_scores[player.user_id] === score)
        return { score, name: scorer?.nickname ?? 'Team' }
    }
    const left = best(myTeam)
    const right = best(myTeam === 1 ? 2 : 1)
    const damagedSide = result.damaged_team == null ? null : result.damaged_team === myTeam ? 'left' : 'right'
    const multiplier = Number(result.multiplier) || 1
    const idol = result.idol
    const song = result.encore

    const leftScore = useMotionValue(0)
    const rightScore = useMotionValue(0)
    const leftText = useTransform(leftScore, (value) => Math.round(value).toLocaleString())
    const rightText = useTransform(rightScore, (value) => Math.round(value).toLocaleString())
    const scoreFill = (value: number) => `${Math.min(100, Math.max(0, (value / MAX_SCORE) * 100))}%`
    const leftFill = useTransform(leftScore, scoreFill)
    const rightFill = useTransform(rightScore, scoreFill)
    const leftRef = useRef<HTMLSpanElement>(null)
    const rightRef = useRef<HTMLSpanElement>(null)
    const damageRef = useRef<HTMLSpanElement>(null)
    const onAppliedRef = useRef(onDamageApplied)
    onAppliedRef.current = onDamageApplied
    const [canPortal, setCanPortal] = useState(false)
    useEffect(() => setCanPortal(true), [])

    useEffect(() => {
        const leftEl = leftRef.current
        const rightEl = rightRef.current
        if (!leftEl || !rightEl) return
        if (!reduce && result.damage > 0 && damagedSide && !damageRef.current) return

        let cancelled = false
        const running: AnimationPlaybackControls[] = []
        const timers: number[] = []
        const track = (controls: AnimationPlaybackControls) => {
            running.push(controls)
            return controls
        }
        const wait = (ms: number) =>
            new Promise<void>((resolve) => {
                timers.push(window.setTimeout(resolve, ms * pace))
            })
        const s = (seconds: number) => seconds * pace
        const apply = () => {
            if (!cancelled) onAppliedRef.current?.()
        }

        leftScore.set(reduce ? left.score : 0)
        rightScore.set(reduce ? right.score : 0)

        const run = async () => {
            if (reduce) {
                track(animate(leftEl, { opacity: 1 }, { duration: 0.15 }))
                track(animate(rightEl, { opacity: 1 }, { duration: 0.15 }))
                await wait(250)
                apply()
                return
            }

            track(animate([leftEl, rightEl], { opacity: 1, scale: [0.6, 1] }, { duration: s(0.3), ease: 'backOut' }))
            await Promise.all([
                track(animate(leftScore, left.score, { duration: s(0.7), ease: 'easeOut' })),
                track(animate(rightScore, right.score, { duration: s(0.7), ease: 'easeOut' })),
            ])
            await wait(350)
            if (cancelled) return

            if (!damagedSide || result.damage <= 0) {
                await track(animate([leftEl, rightEl], { opacity: GHOST_OPACITY }, { duration: s(0.3) }))
                apply()
                return
            }

            const scores = { left: leftEl, right: rightEl }
            const totals = { left: left.score, right: right.score }
            const winnerSide = damagedSide === 'left' ? 'right' : 'left'
            const winnerEl = scores[winnerSide]
            const loserEl = scores[damagedSide]

            if (totals[winnerSide] >= totals[damagedSide]) {
                const winnerRect = winnerEl.getBoundingClientRect()
                const loserRect = loserEl.getBoundingClientRect()
                const clashX =
                    loserRect.left + loserRect.width / 2 - (winnerRect.left + winnerRect.width / 2)
                await track(animate(winnerEl, { x: clashX * 0.75 }, { duration: s(0.22), ease: 'easeIn' }))
                if (cancelled) return
            }

            const damageEl = damageRef.current
            const loserRect = loserEl.getBoundingClientRect()
            if (!damageEl) {
                apply()
                return
            }

            const numberEl = damageEl.firstElementChild
            const numberRect = (numberEl ?? damageEl).getBoundingClientRect()
            const box = damageEl.getBoundingClientRect()
            const x = loserRect.left + (loserRect.width - numberRect.width) / 2 - (numberRect.left - box.left)
            const y = loserRect.top + (loserRect.height - numberRect.height) / 2
            await track(animate(damageEl, { x, y }, { duration: 0 }))
            if (cancelled) return
            track(animate(loserEl, { opacity: 0 }, { duration: s(0.08) }))
            track(animate(damageEl, { opacity: 1 }, { duration: s(0.25), ease: 'easeOut' }))
            await track(animate(winnerEl, { x: 0, opacity: GHOST_OPACITY }, { duration: s(0.3), ease: 'easeOut' }))
            await wait(250)
            if (cancelled) return

            const bar = document.querySelector(`[data-duel-health="${damagedSide}"]`)
            const damageRect = damageEl.getBoundingClientRect()
            let targetX = loserRect.left
            let targetY = loserRect.top - 40
            if (bar) {
                const barRect = bar.getBoundingClientRect()
                const centerX =
                    damagedSide === 'left'
                        ? barRect.right - barRect.width * 0.22
                        : barRect.left + barRect.width * 0.22
                targetX = centerX - damageRect.width / 2
                targetY = barRect.bottom + 2
            }

            await track(
                animate(damageEl, { x: targetX, y: targetY }, { duration: s(0.4), ease: [0.65, 0, 0.35, 1] })
            )
            if (cancelled) return
            apply()
            track(animate(loserEl, { opacity: GHOST_OPACITY }, { duration: s(0.3) }))
            await wait(700)
            if (cancelled) return
            await track(animate(damageEl, { opacity: 0, y: targetY + 8 }, { duration: s(0.35) }))
        }

        void run()

        return () => {
            cancelled = true
            timers.forEach((id) => window.clearTimeout(id))
            running.forEach((controls) => controls.stop())
        }
        // Scores and damage are fixed for a round; replaying would restart the count-up.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [result.round_no, result.damage, damagedSide, left.score, right.score, reduce, canPortal, pace])

    return (
        <motion.div
            className='absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/55 p-2 sm:p-4'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
        >
            <motion.div
                initial={reduce ? { opacity: 0 } : { y: 16, opacity: 0 }}
                animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
                className='w-full max-w-sm rounded-md bg-white p-3 text-center sm:p-4 dark:bg-zinc-900'
            >
                {song?.artwork_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={song.artwork_url}
                        alt=''
                        className={`mx-auto aspect-square w-full rounded-lg object-cover ${look.image}`}
                    />
                ) : idol?.img_bucket ? (
                    <div className={`mx-auto w-full ${look.image}`}>
                        <DuelRoundImage
                            idol={idol}
                            imageMode={imageMode}
                            guessesUsed={0}
                            maxGuesses={MAX_GUESSES}
                            revealed
                        />
                    </div>
                ) : null}
                <p className='mt-3 text-xl font-bold tracking-wide break-words uppercase sm:text-2xl'>{result.answer}</p>
                <div className='mt-3 grid grid-cols-2 gap-3'>
                    <div>
                        <motion.span
                            ref={leftRef}
                            className={`block text-3xl font-black tabular-nums ${look.score}`}
                            style={variant === 'slow' ? { textShadow: PINK_OUTLINE } : undefined}
                            initial={{ opacity: 0 }}
                        >
                            {leftText}
                        </motion.span>
                        <span className='mx-auto mt-1 block h-1 w-14 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700' aria-hidden>
                            <motion.span className='block h-full rounded-full bg-pink-500' style={{ width: leftFill }} />
                        </span>
                        <span className='block truncate text-xs sm:text-sm'>{left.name}</span>
                    </div>
                    <div>
                        <motion.span
                            ref={rightRef}
                            className={`block text-3xl font-black tabular-nums ${look.score}`}
                            style={variant === 'slow' ? { textShadow: PINK_OUTLINE } : undefined}
                            initial={{ opacity: 0 }}
                        >
                            {rightText}
                        </motion.span>
                        <span className='mx-auto mt-1 block h-1 w-14 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700' aria-hidden>
                            <motion.span className='block h-full rounded-full bg-pink-500' style={{ width: rightFill }} />
                        </span>
                        <span className='block truncate text-xs sm:text-sm'>{right.name}</span>
                    </div>
                </div>
                {result.damage <= 0 || !damagedSide ? (
                    <p className='mt-3 text-sm text-zinc-500'>No damage</p>
                ) : reduce ? (
                    <p
                        className={`mt-3 font-black ${look.damage}`}
                        style={variant === 'slow' ? { textShadow: PINK_OUTLINE } : undefined}
                    >
                        -{result.damage.toLocaleString()}
                    </p>
                ) : null}
            </motion.div>
            {canPortal && result.damage > 0 && damagedSide && !reduce
                ? createPortal(
                      <motion.span
                          ref={damageRef}
                          className={`pointer-events-none fixed top-0 left-0 z-40 flex items-center gap-2 font-black whitespace-nowrap ${look.damage}`}
                          style={variant === 'slow' ? { textShadow: PINK_OUTLINE } : undefined}
                          initial={{ opacity: 0, scale: 1 }}
                      >
                          <span>{result.damage.toLocaleString()}</span>
                          {multiplier > 1 ? (
                              <span className='rounded-full bg-amber-300 px-2.5 py-1 text-2xl font-black text-amber-950 [text-shadow:none]'>
                                  {formatMultiplier(multiplier)}
                              </span>
                          ) : null}
                      </motion.span>,
                      document.body
                  )
                : null}
        </motion.div>
    )
}
