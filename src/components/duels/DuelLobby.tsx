'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import localFont from 'next/font/local'
import copy from 'copy-to-clipboard'
import { useEffect, useState } from 'react'
import DuelButton from '@/components/duels/DuelButton'
import DuelLobbySettingsModal, {
    DuelLobbySummary,
} from '@/components/duels/DuelLobbySettings'
import SeatBadge from '@/components/duels/SeatBadge'
import { saveDuelConfig } from '@/lib/duels/config'
import type {
    DuelConfig,
    DuelLobby as Lobby,
    DuelPlayer,
} from '@/lib/duels/types'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export default function DuelLobby({
    lobby,
    myId,
    isHost,
    onlineIds,
    reconnecting = false,
    onChangeConfig,
    onMove,
    onKick,
    onStart,
    onLeave,
    canStart,
    starting = false,
    error = '',
}: {
    lobby: Lobby
    myId: string
    isHost: boolean
    onlineIds: string[]
    reconnecting?: boolean
    canStart: boolean
    error?: string
    onChangeConfig: (config: DuelConfig) => void
    onMove: (userId: string, team: 1 | 2) => void | Promise<boolean | void>
    onKick: (userId: string) => void
    onStart: () => void
    onLeave: () => void
    starting?: boolean
}) {
    const reduce = useReducedMotion()
    const [copied, setCopied] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [swapUntil, setSwapUntil] = useState(0)
    const [now, setNow] = useState(() => Date.now())
    const [joinLabel, setJoinLabel] = useState('idolguessr.fun/join')

    useEffect(() => {
        setJoinLabel(`${window.location.host}/join`)
    }, [])

    useEffect(() => {
        if (swapUntil <= Date.now()) return
        const timer = window.setInterval(() => setNow(Date.now()), 250)
        return () => window.clearInterval(timer)
    }, [swapUntil])

    useEffect(() => {
        if (!copied) return
        const timeout = window.setTimeout(() => setCopied(false), 1600)
        return () => window.clearTimeout(timeout)
    }, [copied])

    const host = lobby.members.find(
        (member) => member.user_id === lobby.host_id
    )
    const me = lobby.members.find((member) => member.user_id === myId)
    const partyTitle = host ? `${host.nickname.toUpperCase()}'S PARTY` : 'PARTY'

    const changeConfig = (config: DuelConfig) => {
        const visual = { ...config, game_mode: 'visual' as const }
        saveDuelConfig(visual)
        onChangeConfig(visual)
    }

    const copyInvite = () => {
        copy(`${window.location.origin}/join?code=${lobby.code.toUpperCase()}`)
        setCopied(true)
    }

    const seats = (team: 1 | 2) => {
        const filled = lobby.members.filter((member) => member.team === team)
        const compact = filled.length > 2
        return (
            <div
                className={`flex w-full flex-col items-center rounded-2xl bg-gray-100 px-4 py-4 sm:max-w-xs sm:rounded-3xl sm:px-5 sm:py-6 dark:bg-zinc-900 ${
                    team === 1 ? 'sm:justify-self-start' : 'sm:justify-self-end'
                } ${compact ? 'sm:max-w-sm' : ''}`}
                role='list'
                aria-label={`Team ${team}`}
            >
                <p className='mb-3 text-[11px] font-bold tracking-[0.22em] text-gray-400 uppercase sm:mb-4 dark:text-zinc-500'>
                    Team {team}
                </p>
                <div
                    className={
                        compact
                            ? 'flex max-h-44 w-full flex-col gap-1 overflow-y-auto sm:max-h-64'
                            : 'flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-3'
                    }
                >
                    {filled.length === 0 ? (
                        <p className='text-sm text-gray-400 dark:text-zinc-500'>
                            Waiting
                        </p>
                    ) : (
                        filled.map((member) => (
                            <PlayerSeat
                                key={member.user_id}
                                member={member}
                                team={team}
                                host={member.user_id === lobby.host_id}
                                self={member.user_id === myId}
                                compact={compact}
                                online={onlineIds.includes(member.user_id)}
                                canManage={isHost && member.user_id !== myId}
                                onMove={() =>
                                    onMove(member.user_id, team === 1 ? 2 : 1)
                                }
                                onKick={() => onKick(member.user_id)}
                                reduce={reduce}
                            />
                        ))
                    )}
                </div>
            </div>
        )
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0.15 : 0.35 }}
            className='mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pb-6 sm:px-8 sm:pb-8'
        >
            <header className='flex w-full flex-col gap-3 sm:flex-row sm:items-start'>
                <div className='order-2 min-w-0 flex-1 rounded-md bg-gray-100 px-3 py-3 sm:order-1 sm:px-5 sm:py-4 dark:bg-zinc-900'>
                    <button
                        type='button'
                        onClick={copyInvite}
                        title='Copy invite link'
                        aria-label={
                            copied
                                ? 'Invite link copied'
                                : `Copy invite link for party ${lobby.code.toUpperCase()}`
                        }
                        className='group flex w-full min-w-0 cursor-pointer flex-col items-stretch gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-600 md:flex-row md:items-start md:justify-between md:gap-6'
                    >
                        <span className='flex min-w-0 flex-1 flex-col'>
                            <span className='truncate text-xs font-medium tracking-wide text-gray-400 uppercase dark:text-zinc-400'>
                                {partyTitle}
                            </span>
                            <span className='mt-1 flex min-h-8 min-w-0 items-center gap-2 md:min-h-12 md:gap-2.5'>
                                <LinkIcon className='text-gray-400 transition-colors duration-150 group-hover:text-black dark:text-white/65 dark:group-hover:text-white' />
                                <AnimatePresence mode='popLayout' initial={false}>
                                    <motion.span
                                        key={copied ? 'copied' : 'link'}
                                        initial={
                                            reduce
                                                ? { opacity: 0 }
                                                : { opacity: 0, y: 6 }
                                        }
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={
                                            reduce
                                                ? { opacity: 0 }
                                                : { opacity: 0, y: -6 }
                                        }
                                        transition={{
                                            duration: reduce ? 0.12 : 0.18,
                                        }}
                                        className={`${proximaNovaBold.className} min-w-0 flex-1 truncate bg-gradient-to-b from-zinc-800 to-zinc-500 bg-clip-text text-2xl leading-none tracking-tight text-transparent italic transition-[background] duration-150 group-hover:from-black group-hover:to-zinc-700 md:text-4xl lg:text-5xl dark:from-white dark:to-[#c5c0ef] dark:group-hover:from-white dark:group-hover:to-white`}
                                    >
                                        {copied
                                            ? 'COPIED'
                                            : joinLabel.toUpperCase()}
                                    </motion.span>
                                </AnimatePresence>
                            </span>
                        </span>
                        <span className='flex shrink-0 flex-col items-start'>
                            <span className='text-[11px] font-bold tracking-[0.16em] text-[#e6b01e] uppercase'>
                                Party code:
                            </span>
                            <span className='mt-1 flex gap-1 sm:gap-1.5'>
                                {lobby.code
                                    .toUpperCase()
                                    .split('')
                                    .map((char, index) => (
                                        <span
                                            key={`${char}-${index}`}
                                            className={`${proximaNovaBold.className} flex h-9 w-7 items-center justify-center rounded-md bg-black text-lg text-[#ffc626] ring-1 ring-black/15 transition duration-150 group-hover:ring-[#ffc626] sm:h-12 sm:w-10 sm:text-2xl dark:ring-white/15 dark:group-hover:ring-[#ffc626]`}
                                        >
                                            {char}
                                        </span>
                                    ))}
                            </span>
                        </span>
                    </button>
                    <div className='mt-4 grid grid-cols-2 gap-x-3 gap-y-2 sm:mt-5 sm:flex sm:flex-wrap sm:items-end sm:gap-3'>
                        <DuelLobbySummary
                            config={lobby.config}
                            isHost={isHost}
                            playerCount={lobby.members.length}
                            onOpen={() => setSettingsOpen(true)}
                        />
                    </div>
                    {reconnecting ? (
                        <p className='mt-3 text-xs font-semibold text-amber-600 dark:text-amber-300'>
                            Reconnecting...
                        </p>
                    ) : null}
                </div>
                <div className='order-1 ml-auto flex shrink-0 items-center gap-2 sm:order-2'>
                    {isHost ? (
                        <RoundButton
                            label='Lobby settings'
                            accent
                            onClick={() => setSettingsOpen(true)}
                        >
                            <SlidersIcon />
                        </RoundButton>
                    ) : null}
                    <RoundButton label='Leave lobby' onClick={onLeave}>
                        <ExitIcon />
                    </RoundButton>
                </div>
            </header>

            <div className='relative flex flex-1 items-center py-5 sm:py-6'>
                <div className='relative flex w-full flex-col items-stretch gap-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-6'>
                    {seats(1)}
                    <div className='z-10 flex w-full flex-col items-center justify-self-center text-center sm:w-max'>
                        <motion.p
                            initial={
                                reduce
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.92 }
                            }
                            animate={{ opacity: 1, scale: 1 }}
                            transition={
                                reduce
                                    ? { duration: 0.15 }
                                    : {
                                          type: 'spring',
                                          stiffness: 220,
                                          damping: 18,
                                      }
                            }
                            className='text-5xl leading-none font-black tracking-[0.08em] text-black italic sm:text-8xl dark:text-zinc-100'
                        >
                            VS
                        </motion.p>
                        {me ? (
                            <button
                                type='button'
                                disabled={Math.max(0, swapUntil - now) > 0}
                                onClick={() => {
                                    if (Math.max(0, swapUntil - now) > 0) return
                                    void Promise.resolve(
                                        onMove(myId, me.team === 1 ? 2 : 1)
                                    ).then((ok) => {
                                        if (ok !== false) setSwapUntil(Date.now() + 5000)
                                    })
                                }}
                                className='relative mt-4 flex h-11 w-full max-w-xs cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-pink-500 px-10 text-sm font-semibold text-pink-600 transition-colors hover:bg-pink-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 disabled:cursor-not-allowed disabled:opacity-40 sm:mt-5 sm:w-auto sm:px-12 dark:text-pink-400'
                            >
                                <SwapIcon className='h-4 w-4' />
                                {Math.max(0, swapUntil - now) > 0
                                    ? `Swap team (${Math.ceil((swapUntil - now) / 1000)}s)`
                                    : 'Swap team'}
                            </button>
                        ) : null}
                    </div>
                    {seats(2)}
                </div>
            </div>

            <footer
                className='flex min-h-16 flex-col items-center justify-center gap-2 text-center'
                aria-live='polite'
            >
                {error && !settingsOpen ? (
                    <p className='text-sm text-red-600 dark:text-red-400'>
                        {error}
                    </p>
                ) : null}
                {isHost && canStart ? (
                    <DuelButton
                        onClick={onStart}
                        disabled={starting}
                        className='px-10 py-2.5 tracking-[0.18em]'
                    >
                        {starting ? 'Starting...' : 'Start'}
                    </DuelButton>
                ) : (
                    <p className='max-w-full text-base leading-snug font-bold tracking-[0.08em] text-black uppercase italic sm:text-xl sm:tracking-[0.14em] dark:text-zinc-100'>
                        {starting
                            ? 'Starting...'
                            : canStart
                              ? 'Waiting for the host'
                              : 'Invite players to start...'}
                    </p>
                )}
            </footer>

            <DuelLobbySettingsModal
                open={isHost && settingsOpen}
                config={lobby.config}
                error={error}
                onClose={() => setSettingsOpen(false)}
                onChangeConfig={changeConfig}
            />
        </motion.div>
    )
}

function PlayerSeat({
    member,
    team,
    host,
    self,
    compact,
    online,
    canManage,
    onMove,
    onKick,
    reduce,
}: {
    member: DuelPlayer
    team: 1 | 2
    host: boolean
    self: boolean
    compact: boolean
    online: boolean
    canManage: boolean
    onMove: () => void
    onKick: () => void
    reduce: boolean | null
}) {
    return (
        <motion.div
            role='listitem'
            layout
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0.15 : 0.28 }}
            className={compact ? 'w-full' : undefined}
        >
            <span
                className={`flex max-w-full min-w-0 items-center gap-2 ${
                    compact ? 'w-full justify-between rounded-xl px-1 py-1' : 'justify-center'
                }`}
            >
                <span className='flex min-w-0 items-center gap-2'>
                    <span
                        className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                        title={online ? 'Online' : 'Offline'}
                    />
                    <span className='sr-only'>{online ? 'Online' : 'Offline'}</span>
                    <span
                        className={`min-w-0 truncate font-bold text-black dark:text-zinc-100 ${
                            compact ? 'text-sm' : 'text-base sm:text-xl'
                        }`}
                    >
                        {member.nickname}
                    </span>
                    {host ? <SeatBadge kind='host' /> : null}
                    {self ? <SeatBadge kind='you' /> : null}
                </span>
                {canManage ? (
                    <span className='flex shrink-0 items-center'>
                        <button
                            type='button'
                            onClick={onMove}
                            aria-label={`Move ${member.nickname} to team ${team === 1 ? 2 : 1}`}
                            className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-black dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white ${
                                compact ? 'h-8 w-8' : 'h-10 w-10'
                            }`}
                        >
                            <SwapIcon className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
                        </button>
                        <button
                            type='button'
                            onClick={onKick}
                            aria-label={`Kick ${member.nickname}`}
                            className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-red-500 dark:text-zinc-400 dark:hover:bg-white/10 ${
                                compact ? 'h-8 w-8' : 'h-10 w-10'
                            }`}
                        >
                            <KickIcon className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
                        </button>
                    </span>
                ) : null}
            </span>
        </motion.div>
    )
}

function RoundButton({
    label,
    onClick,
    accent = false,
    children,
}: {
    label: string
    onClick: () => void
    accent?: boolean
    children: React.ReactNode
}) {
    return (
        <button
            type='button'
            aria-label={label}
            onClick={onClick}
            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-gray-100 text-black transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 ${
                accent ? 'border border-pink-600' : ''
            }`}
        >
            {children}
        </button>
    )
}

function LinkIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            className={`h-5 w-5 shrink-0 md:h-6 md:w-6 lg:h-7 lg:w-7 ${className}`}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.25'
            aria-hidden
        >
            <path
                strokeLinecap='round'
                d='M10 13a5 5 0 0 0 7.5.4l2.1-2.1a5 5 0 0 0-7.1-7.1L11.2 5.5'
            />
            <path
                strokeLinecap='round'
                d='M14 11a5 5 0 0 0-7.5-.4l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.3-1.3'
            />
        </svg>
    )
}

function SlidersIcon() {
    return (
        <svg
            className='h-5 w-5'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.8'
            aria-hidden
        >
            <path strokeLinecap='round' d='M4 7h16M4 12h16M4 17h16' />
            <circle cx='8' cy='7' r='2.1' fill='currentColor' stroke='none' />
            <circle cx='15' cy='12' r='2.1' fill='currentColor' stroke='none' />
            <circle cx='10' cy='17' r='2.1' fill='currentColor' stroke='none' />
        </svg>
    )
}

function ExitIcon() {
    return (
        <svg
            className='h-5 w-5'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.8'
            aria-hidden
        >
            <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M10 7V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-1'
            />
            <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M4 12h10M11 9l3 3-3 3'
            />
        </svg>
    )
}

function SwapIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            aria-hidden
        >
            <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M7 8h12M16 5l3 3-3 3M17 16H5M8 13l-3 3 3 3'
            />
        </svg>
    )
}

function KickIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            aria-hidden
        >
            <path strokeLinecap='round' d='M6 6l12 12M18 6 6 18' />
        </svg>
    )
}

