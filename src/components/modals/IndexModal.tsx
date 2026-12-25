'use client'

import Image from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import ClassicIcon from '@/components/icons/ClassicIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import EncoreIcon from '@/components/icons/EncoreIcon'
import UnshuffledIcon from '@/components/icons/UnshuffledIcon'
import { isEncoreModeEnabled } from '@/lib/music'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import VisualModeModal from '@/components/modals/VisualModeModal'
import GameModeModal from '@/components/modals/GameModeModal'
import { getDailyCounts, type DailyCounts } from '@/lib/supabase'

interface IndexModalProps {
    isOpen: boolean
    onDaily: () => void
    onInfinite: () => void
    onHangul: () => void
    onChallenge?: () => void
    onDuels?: () => void
    onParty?: () => void
    onUnshuffled?: () => void
    onUnshuffledDaily?: () => void
    onEncore?: () => void
    onEncoreDaily?: () => void
    onClassic?: () => void
    onClassicDaily?: () => void
}

const amsterdamClock = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Amsterdam',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
})

const amsterdamDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
})

const enterMotion = {
    hidden: { opacity: 0, y: 14 },
    show: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.38, ease: 'easeOut' as const },
    },
}

const staticMotion = {
    hidden: { opacity: 1, y: 0 },
    show: { opacity: 1, y: 0, transition: { duration: 0 } },
}

const listMotion = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
}

const listStatic = {
    hidden: {},
    show: { transition: { staggerChildren: 0 } },
}

function countdownLabel(now: number) {
    const parts = amsterdamClock.formatToParts(new Date(now))
    const read = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((part) => part.type === type)?.value ?? 0)
    const hour = read('hour') % 24
    const minute = read('minute')
    const second = read('second')
    let remaining = 24 * 3600 - (hour * 3600 + minute * 60 + second)
    if (remaining >= 24 * 3600) remaining = 0
    const hours = Math.floor(remaining / 3600)
    const minutes = Math.floor((remaining % 3600) / 60)
    const seconds = remaining % 60
    return [hours, minutes, seconds]
        .map((value) => String(value).padStart(2, '0'))
        .join(':')
}

function DailyClock() {
    const [now, setNow] = useState<number | null>(null)

    useEffect(() => {
        const tick = () => setNow(Date.now())
        tick()
        const id = window.setInterval(tick, 1000)
        return () => window.clearInterval(id)
    }, [])

    return (
        <p className='mt-2 min-h-5 text-center text-base text-zinc-900 dark:text-white'>
            {now == null ? (
                '\u00A0'
            ) : (
                <>
                    <span className='font-bold'>
                        {amsterdamDate.format(now)}
                    </span>
                    <span className='font-medium text-zinc-500 dark:text-zinc-400'>
                        {' '}
                        · new idols in{' '}
                    </span>
                    <span className='font-semibold tabular-nums'>
                        {countdownLabel(now)}
                    </span>
                </>
            )}
        </p>
    )
}

function IconBubble({
    children,
    tone = 'neutral',
    className = '',
}: {
    children: ReactNode
    tone?: 'neutral' | 'pink' | 'amber'
    className?: string
}) {
    const tones = {
        neutral:
            'bg-zinc-100 text-zinc-700 dark:bg-[#2a2a2a] dark:text-zinc-100',
        pink: 'bg-pink-100 text-pink-600 dark:bg-[#3d1834] dark:text-pink-100',
        amber: 'bg-amber-100 text-amber-700 dark:bg-[#3a2a10] dark:text-amber-300',
    }
    return (
        <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tones[tone]} ${className}`}
        >
            {children}
        </span>
    )
}

const cardClass =
    'cursor-pointer rounded-[24px] border border-zinc-200 bg-white text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 dark:border-white/8 dark:bg-[#161616] dark:hover:border-white/15 dark:hover:bg-[#1e1e1e]'

export default function IndexModal({
    isOpen,
    onDaily,
    onInfinite,
    onHangul,
    onChallenge,
    onDuels,
    onParty,
    onUnshuffled,
    onUnshuffledDaily,
    onEncore,
    onEncoreDaily,
    onClassic,
    onClassicDaily,
}: IndexModalProps) {
    const reduced = useReducedMotion()
    const [isClosing, setIsClosing] = useState(false)
    const [visualOpen, setVisualOpen] = useState(false)
    const [unshuffledOpen, setUnshuffledOpen] = useState(false)
    const [encoreOpen, setEncoreOpen] = useState(false)
    const [classicOpen, setClassicOpen] = useState(false)
    const [multiplayerOpen, setMultiplayerOpen] = useState(false)
    const [dailyCounts, setDailyCounts] = useState<DailyCounts | null>(null)

    useEffect(() => {
        if (!isOpen) {
            setVisualOpen(false)
            setUnshuffledOpen(false)
            setEncoreOpen(false)
            setClassicOpen(false)
            setMultiplayerOpen(false)
        }
    }, [isOpen])

    useEffect(() => {
        if (!isOpen) return
        setIsClosing(false)
        getDailyCounts()
            .then(setDailyCounts)
            .catch(() =>
                setDailyCounts({ classic: 0, visual: 0, unshuffled: 0 })
            )
    }, [isOpen])

    if (!isOpen) return null

    const openClassic = () => setClassicOpen(true)
    const encoreEnabled = isEncoreModeEnabled()

    return (
        <div
            className={`fixed inset-0 z-40 overflow-y-auto bg-zinc-100 transition-opacity duration-300 dark:bg-black ${isClosing ? 'opacity-0' : 'opacity-100'}`}
        >
            <div className='flex min-h-full items-center justify-center px-4 py-10'>
                <div className='flex w-full max-w-[740px] flex-col items-center'>
                    <Image
                        src='/images/idolguessr-logo.webp'
                        alt='IdolGuessr'
                        width={420}
                        height={160}
                        priority
                        className='h-auto w-[230px] sm:w-[300px] dark:invert'
                        style={{ colorScheme: 'light' }}
                    />

                    <p className='mt-3 text-center text-lg font-medium text-zinc-800 sm:text-3xl dark:text-white'>
                        How well do you know your favorite idols?
                    </p>
                    <DailyClock />

                    <motion.div
                        className='mt-7 grid w-full grid-cols-2 gap-3 md:grid-cols-3'
                        variants={reduced ? listStatic : listMotion}
                        initial='hidden'
                        animate='show'
                    >
                        <motion.div
                            variants={reduced ? staticMotion : enterMotion}
                            className='relative col-span-2 flex h-full min-h-[228px] flex-col overflow-hidden rounded-[28px] border-2 border-pink-500 bg-white p-5 text-left shadow-[0_0_40px_-16px_rgba(236,72,153,0.85)] md:col-span-1 md:row-span-2 dark:border-[#ff4fa3] dark:bg-[#120910]'
                        >
                            <button
                                type='button'
                                aria-label='Classic'
                                onClick={openClassic}
                                className='absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500'
                            />
                            <div className='pointer-events-none relative z-10 flex h-full flex-1 flex-col'>
                                <div className='flex items-center gap-3'>
                                    <IconBubble tone='pink'>
                                        <ClassicIcon size={22} />
                                    </IconBubble>
                                    <span className='rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white'>
                                        MOST PLAYED
                                    </span>
                                </div>
                                <h2 className='mt-4 text-[1.7rem] leading-none font-bold'>
                                    Classic
                                </h2>
                                <p className='mt-2 max-w-[15rem] text-sm leading-snug text-zinc-500 dark:text-zinc-400'>
                                    Guess the idol based on their attibutes
                                </p>
                                <div className='mt-auto pt-5'>
                                    <button
                                        type='button'
                                        onClick={(event) => {
                                            event.stopPropagation()
                                            onClassicDaily?.()
                                        }}
                                        className='pointer-events-auto w-fit cursor-pointer rounded-full bg-pink-500 px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-pink-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
                                    >
                                        Daily
                                        {dailyCounts?.classic
                                            ? ` #${dailyCounts.classic}`
                                            : ''}
                                    </button>
                                </div>
                            </div>
                        </motion.div>

                        <motion.button
                            type='button'
                            variants={reduced ? staticMotion : enterMotion}
                            onClick={() => setVisualOpen(true)}
                            className={`relative flex min-h-[132px] flex-col p-4 ${cardClass}`}
                        >
                            <IconBubble>
                                <MaskIcon src='/icons/image.svg' size={20} />
                            </IconBubble>
                            {dailyCounts?.visual ? (
                                <span className='absolute top-3.5 right-3.5 rounded-full bg-pink-500 px-2 py-0.5 text-xs font-bold text-white'>
                                    #{dailyCounts.visual}
                                </span>
                            ) : null}
                            <span className='mt-3 text-lg leading-tight font-bold'>
                                Visual
                            </span>
                            <span className='text-sm text-zinc-500 dark:text-zinc-400'>
                                Pixelated or zoomed photo
                            </span>
                        </motion.button>

                        <motion.button
                            type='button'
                            variants={reduced ? staticMotion : enterMotion}
                            onClick={() => setUnshuffledOpen(true)}
                            className={`relative flex min-h-[132px] flex-col p-4 ${cardClass}`}
                        >
                            <IconBubble>
                                <UnshuffledIcon size={22} />
                            </IconBubble>
                            {dailyCounts?.unshuffled ? (
                                <span className='absolute top-3.5 right-3.5 rounded-full bg-pink-500 px-2 py-0.5 text-xs font-bold text-white'>
                                    #{dailyCounts.unshuffled}
                                </span>
                            ) : null}
                            <span className='mt-3 text-lg leading-tight font-bold'>
                                Unshuffled
                            </span>
                            <span className='text-sm text-zinc-500 dark:text-zinc-400'>
                                Put the scrambled pieces back together
                            </span>
                        </motion.button>

                        {encoreEnabled && (
                            <motion.button
                                type='button'
                                variants={reduced ? staticMotion : enterMotion}
                                onClick={() => setEncoreOpen(true)}
                                className={`relative flex min-h-[132px] flex-col p-4 ${cardClass}`}
                            >
                                <IconBubble>
                                    <EncoreIcon size={22} />
                                </IconBubble>
                                <span className='mt-3 text-lg leading-tight font-bold'>
                                    Encore
                                </span>
                                <span className='text-sm text-zinc-500 dark:text-zinc-400'>
                                    Guess the song using snippets
                                </span>
                            </motion.button>
                        )}

                        <motion.button
                            type='button'
                            variants={reduced ? staticMotion : enterMotion}
                            onClick={onHangul}
                            className={`${encoreEnabled ? '' : 'col-span-2 '}flex items-center gap-3 px-4 py-3.5 ${cardClass}`}
                        >
                            <IconBubble>
                                <span className='text-[17px] leading-none font-bold'>
                                    한
                                </span>
                            </IconBubble>
                            <span className='min-w-0 flex-1'>
                                <span className='block text-lg leading-tight font-bold'>
                                    Hangul
                                </span>
                                <span className='block text-sm text-zinc-500 dark:text-zinc-400'>
                                    Type the English name from Korean
                                </span>
                            </span>
                        </motion.button>

                        <motion.button
                            type='button'
                            variants={reduced ? staticMotion : enterMotion}
                            onClick={() => setMultiplayerOpen(true)}
                            aria-label='Play multiplayer'
                            className='col-span-2 flex cursor-pointer items-center gap-3 rounded-full border-2 border-amber-500 bg-white px-3 py-2 text-left transition-colors hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 md:col-span-3 dark:border-[#f5b025] dark:bg-[#14120c] dark:hover:bg-[#1c1810]'
                        >
                            <IconBubble tone='amber' className='h-10 w-10'>
                                <MaskIcon src='/icons/people.svg' size={20} />
                            </IconBubble>
                            <span className='min-w-0 flex-1'>
                                <span className='flex items-center gap-2'>
                                    <span className='text-base font-bold'>
                                        Multiplayer
                                    </span>
                                    <span className='rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-black'>
                                        BETA
                                    </span>
                                </span>
                                <span className='block text-[13px] leading-tight text-zinc-500 sm:text-sm dark:text-zinc-400'>
                                    Play duels or host parties with your
                                    friends!
                                </span>
                            </span>
                            <span className='shrink-0 rounded-full bg-amber-500 px-3.5 py-1.5 text-sm font-bold text-black'>
                                Play now
                            </span>
                        </motion.button>
                    </motion.div>
                </div>
            </div>
            <VisualModeModal
                open={visualOpen}
                onClose={() => setVisualOpen(false)}
                onDaily={() => {
                    setIsClosing(true)
                    setTimeout(onDaily, 300)
                }}
                onInfinite={onInfinite}
                onChallenge={() => onChallenge?.()}
            />
            <GameModeModal
                game='unshuffled'
                open={unshuffledOpen}
                onClose={() => setUnshuffledOpen(false)}
                onDaily={() => onUnshuffledDaily?.()}
                onUnlimited={() => onUnshuffled?.()}
            />
            <GameModeModal
                game='encore'
                open={encoreOpen}
                onClose={() => setEncoreOpen(false)}
                onDaily={() => onEncoreDaily?.()}
                onUnlimited={() => onEncore?.()}
            />
            <GameModeModal
                game='classic'
                open={classicOpen}
                onClose={() => setClassicOpen(false)}
                onDaily={() => onClassicDaily?.()}
                onUnlimited={() => onClassic?.()}
            />
            <MultiplayerModeModal
                open={multiplayerOpen}
                onClose={() => setMultiplayerOpen(false)}
                onDuels={() => onDuels?.()}
                onParty={() => onParty?.()}
            />
        </div>
    )
}
