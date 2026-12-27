'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import DuelButton from '@/components/duels/DuelButton'
import DuelLobbyInvite from '@/components/duels/DuelLobbyInvite'
import DuelLobbySettingsModal, {
    DuelLobbySummary,
} from '@/components/duels/DuelLobbySettings'
import DuelPartySettingsModal from '@/components/duels/DuelPartySettings'
import DuelReconnectNotice from '@/components/duels/DuelReconnectNotice'
import AwardBadge from '@/components/duels/AwardBadge'
import SeatBadge from '@/components/duels/SeatBadge'
import TruncatedName from '@/components/duels/TruncatedName'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'
import { normalizeDuelConfig, saveDuelConfig } from '@/lib/duels/config'
import type {
    DuelConfig,
    DuelLobby as Lobby,
    DuelPlayer,
} from '@/lib/duels/types'
import localFont from 'next/font/local'

const maleoTrials = localFont({
    src: '../../../public/fonts/maleotrials-black.otf',
})

export default function DuelLobby({
    lobby,
    myId,
    isHost,
    memberOnline,
    absentCount = 0,
    notice = '',
    reconnecting = false,
    onChangeConfig,
    onMove,
    onKick,
    onStart,
    onLeave,
    onReconnect,
    canStart,
    starting = false,
    error = '',
}: {
    lobby: Lobby
    myId: string
    isHost: boolean
    memberOnline: (userId: string) => boolean | null
    absentCount?: number
    notice?: string
    reconnecting?: boolean
    canStart: boolean
    error?: string
    onChangeConfig: (config: DuelConfig) => void
    onMove: (userId: string, team: 1 | 2) => void | Promise<boolean | void>
    onKick: (userId: string) => void
    onStart: () => void
    onLeave: () => void
    onReconnect?: () => void
    starting?: boolean
}) {
    const reduce = useReducedMotion()
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [partyOpen, setPartyOpen] = useState(false)
    const [swapUntil, setSwapUntil] = useState(0)
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (swapUntil <= Date.now()) return
        const timer = window.setInterval(() => setNow(Date.now()), 250)
        return () => window.clearInterval(timer)
    }, [swapUntil])

    const me = lobby.members.find((member) => member.user_id === myId)

    const config = normalizeDuelConfig(lobby.config)
    const inMatch = lobby.status === 'in_match' && !!lobby.match_id

    const changeConfig = (next: DuelConfig) => {
        const nextConfig = normalizeDuelConfig(next)
        saveDuelConfig(nextConfig)
        onChangeConfig(nextConfig)
    }

    const seats = (team: 1 | 2) => {
        const filled = lobby.members.filter((member) => member.team === team)
        return (
            <div
                className='flex w-full flex-col items-center px-2 py-2 sm:px-3 sm:py-3'
                role='list'
                aria-label={`Team ${team}`}
            >
                <p className='mb-3 text-base font-bold text-gray-400 uppercase sm:mb-4 dark:text-zinc-200'>
                    Team {team}
                </p>
                <div className='grid w-full grid-cols-2 items-start justify-items-center gap-x-3 gap-y-4 sm:flex sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-5'>
                    {filled.length === 0 ? (
                        <p className='col-span-2 text-sm text-gray-400 dark:text-zinc-500'>
                            Waiting
                        </p>
                    ) : (
                        filled.map((member) => (
                            <PlayerSeat
                                key={member.user_id}
                                member={member}
                                team={team}
                                host={member.user_id === lobby.host_id}
                                creator={!!member.is_creator}
                                self={member.user_id === myId}
                                online={memberOnline(member.user_id)}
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
            className='mx-auto flex w-full max-w-6xl flex-1 flex-col p-4'
        >
            <header className='flex w-full flex-col gap-3'>
                <div className='ml-auto flex shrink-0 items-center gap-2'>
                    {isHost ? (
                        <RoundButton
                            label='Party settings'
                            accent
                            onClick={() => setPartyOpen(true)}
                        >
                            <SlidersIcon />
                        </RoundButton>
                    ) : null}
                    <RoundButton label='Leave lobby' onClick={onLeave}>
                        <ExitIcon />
                    </RoundButton>
                </div>
                <div className='min-w-0 rounded-2xl border border-black/10 bg-gray-50 p-4 sm:p-5 dark:border-white/10 dark:bg-zinc-900'>
                    <DuelLobbyInvite code={lobby.code} />
                    <div className='mt-4 border-t border-black/10 pt-4 sm:mt-5 sm:pt-5 dark:border-white/10'>
                        <DuelLobbySummary
                            config={config}
                            isHost={isHost}
                            playerCount={lobby.members.length}
                            onOpen={() => setSettingsOpen(true)}
                        />
                    </div>
                    {reconnecting ? (
                        <div className='mt-3 flex flex-wrap items-center gap-3'>
                            <p className='text-xs font-semibold text-amber-600 dark:text-amber-300'>
                                Reconnecting...
                            </p>
                            {onReconnect && !inMatch ? (
                                <DuelButton
                                    onClick={onReconnect}
                                    className='px-3 py-1 text-xs'
                                >
                                    Reconnect
                                </DuelButton>
                            ) : null}
                        </div>
                    ) : null}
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
                            className={`text-3xl leading-none font-black text-black italic sm:text-6xl dark:text-zinc-100 ${maleoTrials.className}`}
                        >
                            VS
                        </motion.p>
                        {me && !inMatch ? (
                            <button
                                type='button'
                                disabled={Math.max(0, swapUntil - now) > 0}
                                onClick={() => {
                                    if (Math.max(0, swapUntil - now) > 0) return
                                    void Promise.resolve(
                                        onMove(myId, me.team === 1 ? 2 : 1)
                                    ).then((ok) => {
                                        if (ok !== false)
                                            setSwapUntil(Date.now() + 5000)
                                    })
                                }}
                                className='relative mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-pink-500 px-4 py-2 text-sm font-bold text-pink-600 transition-colors hover:bg-pink-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-pink-400'
                            >
                                <SwapIcon className='h-4 w-4' />
                                {Math.max(0, swapUntil - now) > 0
                                    ? `SWAP TEAM (${Math.ceil((swapUntil - now) / 1000)}s)`
                                    : 'SWAP TEAM'}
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
                {error && !settingsOpen && !partyOpen ? (
                    <p className='text-sm text-red-600 dark:text-red-400'>
                        {error}
                    </p>
                ) : null}
                {notice ? (
                    <p className='max-w-lg text-sm font-semibold text-amber-700 dark:text-amber-300'>
                        {notice}
                    </p>
                ) : inMatch && onReconnect ? (
                    <DuelReconnectNotice onReconnect={onReconnect} />
                ) : isHost && canStart ? (
                    <DuelButton onClick={onStart} disabled={starting}>
                        {starting ? 'Starting...' : 'Start game!'}
                    </DuelButton>
                ) : (
                    <div className='flex w-full max-w-lg flex-col items-center gap-3 px-4'>
                        <p className='max-w-full text-base leading-snug font-bold tracking-[0.08em] text-black uppercase italic sm:text-xl sm:tracking-[0.14em] dark:text-zinc-100'>
                            {starting
                                ? 'Starting...'
                                : canStart
                                  ? 'Waiting for the host'
                                  : 'Invite players to start...'}
                        </p>
                    </div>
                )}
                {absentCount > 0 ? (
                    <p className='text-sm text-gray-500 dark:text-zinc-400'>
                        {absentCount} away. They won&apos;t be in this match.
                    </p>
                ) : null}
            </footer>

            <DuelLobbySettingsModal
                open={isHost && settingsOpen}
                config={config}
                error={error}
                onClose={() => setSettingsOpen(false)}
                onChangeConfig={changeConfig}
            />
            <DuelPartySettingsModal
                open={isHost && partyOpen}
                config={config}
                playerCount={lobby.members.length}
                error={error}
                onClose={() => setPartyOpen(false)}
                onChangeConfig={changeConfig}
            />
        </motion.div>
    )
}

function PlayerSeat({
    member,
    team,
    host,
    creator,
    self,
    online,
    canManage,
    onMove,
    onKick,
    reduce,
}: {
    member: DuelPlayer
    team: 1 | 2
    host: boolean
    creator: boolean
    self: boolean
    online: boolean | null
    canManage: boolean
    onMove: () => void
    onKick: () => void
    reduce: boolean | null
}) {
    const presence =
        online === true
            ? 'bg-emerald-500'
            : online === false
              ? 'bg-zinc-300 dark:bg-zinc-600'
              : 'border border-zinc-400 bg-transparent dark:border-zinc-500'
    const presenceLabel =
        online === true
            ? 'Online'
            : online === false
              ? 'Away'
              : 'Status unknown'

    return (
        <motion.div
            role='listitem'
            layout
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0.15 : 0.28 }}
            className='flex w-full max-w-full flex-col items-center sm:w-max'
        >
            <PlayerProfileLink
                userId={member.user_id}
                enabled={Boolean(member.has_public_profile)}
                nickname={member.nickname}
                avatarUrl={member.avatar_url}
                className='flex w-full max-w-full flex-col items-center'
            >
            <span className='relative shrink-0'>
                {member.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={member.avatar_url}
                        alt=''
                        referrerPolicy='no-referrer'
                        className='size-12 rounded-full object-cover'
                    />
                ) : (
                    <span className='flex size-12 items-center justify-center rounded-full bg-gray-200 text-sm font-bold text-gray-600 dark:bg-zinc-800 dark:text-zinc-300'>
                        {member.nickname.slice(0, 1).toUpperCase()}
                    </span>
                )}
                <span
                    className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-zinc-950 ${presence}`}
                    title={presenceLabel}
                />
            </span>
            <span className='sr-only'>{presenceLabel}</span>
            <span className='mt-2 flex w-full max-w-full min-w-0 flex-wrap items-center justify-center gap-1.5'>
                <TruncatedName
                    name={member.nickname}
                    className='min-w-0 truncate font-bold text-black dark:text-zinc-100'
                />
                {host ? <SeatBadge kind='host' /> : null}
                {creator ? <SeatBadge kind='creator' /> : null}
                {self ? <SeatBadge kind='you' /> : null}
                <LobbyAwards badges={member.badges ?? []} />
            </span>
            </PlayerProfileLink>
            {canManage ? (
                <span className='mt-1 flex items-center'>
                    <button
                        type='button'
                        onClick={onMove}
                        aria-label={`Move ${member.nickname} to team ${team === 1 ? 2 : 1}`}
                        className='flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-black dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white'
                    >
                        <SwapIcon className='h-4 w-4' />
                    </button>
                    <button
                        type='button'
                        onClick={onKick}
                        aria-label={`Kick ${member.nickname}`}
                        className='flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 hover:text-red-500 dark:text-zinc-400 dark:hover:bg-white/10'
                    >
                        <KickIcon className='h-4 w-4' />
                    </button>
                </span>
            ) : null}
        </motion.div>
    )
}

function LobbyAwards({
    badges,
}: {
    badges: NonNullable<DuelPlayer['badges']>
}) {
    if (badges.length === 0) return null
    const visible = badges.slice(0, 2)
    const hidden = badges.slice(2)
    return (
        <span
            className='flex min-w-0 flex-wrap items-center gap-1'
            title={
                hidden.length > 0
                    ? badges.map((badge) => badge.label).join(', ')
                    : undefined
            }
        >
            {visible.map((badge) => (
                <AwardBadge key={badge.slug} badge={badge} />
            ))}
            {hidden.length > 0 ? (
                <span className='text-[10px] font-bold text-zinc-500'>
                    +{hidden.length}
                </span>
            ) : null}
        </span>
    )
}

function RoundButton({
    label,
    onClick,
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
            className='flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-gray-100 text-black transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
        >
            {children}
        </button>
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
