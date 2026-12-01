'use client'

import { motion, useReducedMotion } from 'motion/react'
import copy from 'copy-to-clipboard'
import { useEffect, useState } from 'react'
import DuelButton from '@/components/duels/DuelButton'
import DuelLobbySettingsModal, {
    DuelLobbySummary,
} from '@/components/duels/DuelLobbySettings'
import { saveDuelConfig } from '@/lib/duels/config'
import type {
    DuelConfig,
    DuelLobby as Lobby,
    DuelPlayer,
} from '@/lib/duels/types'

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
    onMove: (userId: string, team: 1 | 2) => void
    onKick: (userId: string) => void
    onStart: () => void
    onLeave: () => void
    starting?: boolean
}) {
    const reduce = useReducedMotion()
    const [copied, setCopied] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [joinLabel, setJoinLabel] = useState('idolguessr.fun/duels')

    useEffect(() => {
        setJoinLabel(`${window.location.host}/duels`)
    }, [])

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

    const copyLink = () => {
        copy(`${window.location.origin}/duels/${lobby.code}`)
        setCopied(true)
    }

    const seats = (team: 1 | 2) => {
        const filled = lobby.members.filter((member) => member.team === team)
        return (
            <div
                className='flex flex-col items-center'
                role='list'
                aria-label={`Team ${team}`}
            >
                <p className='mb-5 text-[11px] font-bold tracking-[0.22em] text-gray-400 uppercase dark:text-zinc-500'>
                    Team {team}
                </p>
                <div className='flex w-full flex-wrap items-end justify-center gap-x-4 gap-y-6'>
                    {filled.length === 0 ? (
                        <Pad team={team} empty>
                            <span className='sr-only'>
                                Waiting for a player
                            </span>
                        </Pad>
                    ) : (
                        filled.map((member) => (
                            <PlayerSeat
                                key={member.user_id}
                                member={member}
                                team={team}
                                mine={member.user_id === myId}
                                host={member.user_id === lobby.host_id}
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
            className='mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pt-5 pb-8 sm:px-8 sm:pt-7'
        >
            <header>
                <div className='flex items-start justify-between gap-3'>
                    <div className='min-w-0 flex-1'>
                        <p className='truncate text-xs font-medium tracking-wide text-gray-400 uppercase dark:text-zinc-500'>
                            {partyTitle}
                        </p>
                        <div className='mt-1 flex flex-wrap items-center gap-x-4 gap-y-3'>
                            <button
                                type='button'
                                onClick={copyLink}
                                title='Copy invite link'
                                aria-label={
                                    copied
                                        ? 'Invite link copied'
                                        : 'Copy invite link'
                                }
                                className='flex max-w-full cursor-pointer items-center gap-2 text-left text-black transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-600 dark:text-zinc-100'
                            >
                                <LinkIcon />
                                <span className='truncate text-lg font-bold tracking-tight sm:text-2xl'>
                                    {copied ? 'Copied' : joinLabel}
                                </span>
                            </button>
                            <div className='flex items-center gap-2'>
                                <span className='text-[10px] font-medium tracking-wide text-gray-400 uppercase dark:text-zinc-500'>
                                    Party code
                                </span>
                                <span className='flex gap-1'>
                                    {lobby.code.split('').map((char, index) => (
                                        <span
                                            key={`${char}-${index}`}
                                            className='flex h-8 w-7 items-center justify-center rounded-md bg-gray-100 text-[15px] font-bold text-black dark:bg-zinc-800 dark:text-zinc-100'
                                        >
                                            {char}
                                        </span>
                                    ))}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className='flex shrink-0 gap-2'>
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
                </div>
                <div className='mt-5 flex flex-wrap items-end gap-3'>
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
            </header>

            <div className='relative flex flex-1 items-center py-8 sm:py-6'>
                <div className='relative grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-1 sm:gap-6'>
                    {seats(1)}
                    <div className='z-10 flex flex-col items-center pb-8'>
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
                            className='text-6xl leading-none font-black text-black italic sm:text-8xl dark:text-zinc-100'
                        >
                            VS
                        </motion.p>
                        {isHost && me ? (
                            <button
                                type='button'
                                onClick={() =>
                                    onMove(myId, me.team === 1 ? 2 : 1)
                                }
                                className='mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] whitespace-nowrap text-black uppercase transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 sm:mt-4 sm:px-3 sm:text-[11px] sm:tracking-[0.14em] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                            >
                                <SwapIcon />
                                Swap team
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
                    <p className='text-lg font-bold tracking-[0.14em] text-black uppercase italic sm:text-xl dark:text-zinc-100'>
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
    mine,
    host,
    online,
    canManage,
    onMove,
    onKick,
    reduce,
}: {
    member: DuelPlayer
    team: 1 | 2
    mine: boolean
    host: boolean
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
        >
            <Pad team={team} mine={mine} hostBadge={host}>
                <span className='flex max-w-full items-center justify-center gap-1'>
                    <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${online ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                        title={online ? 'Online' : 'Offline'}
                    />
                    <span className='truncate text-sm font-bold text-black sm:text-base dark:text-zinc-100'>
                        {member.nickname}
                    </span>
                    {canManage ? (
                        <>
                            <button
                                type='button'
                                onClick={onMove}
                                aria-label={`Move ${member.nickname} to team ${team === 1 ? 2 : 1}`}
                                className='flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-black dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white'
                            >
                                <SwapIcon />
                            </button>
                            <button
                                type='button'
                                onClick={onKick}
                                aria-label={`Kick ${member.nickname}`}
                                className='flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-red-500 dark:text-zinc-400 dark:hover:bg-white/10'
                            >
                                <KickIcon />
                            </button>
                        </>
                    ) : null}
                </span>
            </Pad>
        </motion.div>
    )
}

function Pad({
    team,
    empty = false,
    mine = false,
    hostBadge = false,
    children,
}: {
    team: 1 | 2
    empty?: boolean
    mine?: boolean
    hostBadge?: boolean
    children?: React.ReactNode
}) {
    const glow = team === 1 ? 'bg-pink-500/55' : 'bg-pink-600/50'

    return (
        <div className='flex w-24 shrink-0 flex-col items-center sm:w-40'>
            <div className='relative h-16 w-full'>
                <div
                    className={`absolute inset-x-0 bottom-1 h-7 rounded-[50%] blur-md ${glow} ${empty ? 'opacity-45' : ''}`}
                />
                <div
                    className={`absolute inset-x-0 bottom-0 h-12 rounded-[50%] border-2 border-dashed shadow-[inset_0_7px_10px_rgba(255,255,255,0.28),inset_0_-8px_12px_rgba(80,0,40,0.35)] ${
                        empty
                            ? 'border-pink-200/40 bg-[radial-gradient(ellipse_at_center,#be185d_0%,#9d174d_70%)]'
                            : mine
                              ? 'border-white/80 bg-[radial-gradient(ellipse_at_center,#f9a8d4_0%,#ec4899_58%,#be185d_100%)]'
                              : 'border-white/50 bg-[radial-gradient(ellipse_at_center,#f472b6_0%,#db2777_58%,#9d174d_100%)]'
                    }`}
                />
                <div className='absolute inset-x-[22%] bottom-7 h-3 rounded-[50%] bg-white/25' />
                {hostBadge ? (
                    <span className='absolute bottom-0 left-1/2 z-10 inline-flex -translate-x-1/2 translate-y-1/2 items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-wide text-zinc-950'>
                        <CrownIcon />
                        HOST
                    </span>
                ) : null}
            </div>
            <div className='mt-4 flex min-h-8 w-full items-center justify-center px-1 text-center'>
                {children}
            </div>
        </div>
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

function LinkIcon() {
    return (
        <svg
            className='h-5 w-5 shrink-0 text-gray-400 dark:text-zinc-500'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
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

function SwapIcon() {
    return (
        <svg
            className='h-3.5 w-3.5'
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

function KickIcon() {
    return (
        <svg
            className='h-3.5 w-3.5'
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

function CrownIcon() {
    return (
        <svg
            className='h-2.5 w-2.5'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden
        >
            <path d='M3 17h18l-1.6-9-4.6 4.2L12 6l-2.8 6.2L4.6 8z' />
        </svg>
    )
}
