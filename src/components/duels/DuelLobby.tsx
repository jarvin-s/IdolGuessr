'use client'

import { motion, useReducedMotion } from 'motion/react'
import copy from 'copy-to-clipboard'
import { useState } from 'react'
import DuelLobbySettingsModal, { DuelLobbySummary } from '@/components/duels/DuelLobbySettings'
import { saveDuelConfig } from '@/lib/duels/config'
import type { DuelConfig, DuelLobby as Lobby } from '@/lib/duels/types'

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
}) {
    const reduce = useReducedMotion()
    const [copied, setCopied] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/duels/${lobby.code}`

    const changeConfig = (config: DuelConfig) => {
        const visual = { ...config, game_mode: 'visual' as const }
        saveDuelConfig(visual)
        onChangeConfig(visual)
    }

    const column = (team: 1 | 2) => {
        const filled = lobby.members.filter((member) => member.team === team)
        return (
            <div className='space-y-2 rounded-md border border-gray-200 p-3 dark:border-zinc-700'>
                <p className='text-xs font-bold tracking-wide uppercase'>Team {team}</p>
                {filled.map((member) => (
                    <motion.div
                        layout
                        key={member.user_id}
                        className='flex items-center justify-between gap-2 rounded-md bg-zinc-100 px-2 py-2 dark:bg-zinc-800'
                    >
                        <span className='flex min-w-0 items-center gap-2'>
                            <span
                                className={`h-2 w-2 rounded-full ${
                                    onlineIds.includes(member.user_id) ? 'bg-emerald-500' : 'bg-zinc-400'
                                }`}
                            />
                            <span className='truncate text-sm'>{member.nickname}</span>
                        </span>
                        {isHost && member.user_id !== myId ? (
                            <span className='flex gap-1'>
                                <button
                                    type='button'
                                    className='cursor-pointer text-xs underline'
                                    onClick={() => onMove(member.user_id, team === 1 ? 2 : 1)}
                                >
                                    Move
                                </button>
                                <button
                                    type='button'
                                    className='cursor-pointer text-xs text-red-500 underline'
                                    onClick={() => onKick(member.user_id)}
                                >
                                    Kick
                                </button>
                            </span>
                        ) : null}
                    </motion.div>
                ))}
                {filled.length === 0 ? (
                    <div className='rounded-md border border-dashed border-zinc-300 px-2 py-3 text-center text-xs text-zinc-400'>
                        Waiting for a player
                    </div>
                ) : null}
            </div>
        )
    }

    return (
        <motion.div initial={reduce ? { opacity: 0 } : undefined} animate={{ opacity: 1 }} className='space-y-4'>
            <div className='text-center'>
                <p className='text-4xl font-bold tracking-[0.35em]'>{lobby.code}</p>
                <button
                    type='button'
                    className='mt-2 cursor-pointer text-sm underline'
                    onClick={() => {
                        copy(link)
                        setCopied(true)
                    }}
                >
                    {copied ? 'Copied' : 'Copy invite link'}
                </button>
                {reconnecting ? (
                    <p className='mt-2 text-xs font-semibold text-amber-600'>Reconnecting...</p>
                ) : null}
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
                {column(1)}
                {column(2)}
            </div>
            <DuelLobbySummary
                config={lobby.config}
                isHost={isHost}
                onOpen={() => setSettingsOpen(true)}
            />
            {error && !settingsOpen ? <p className='text-center text-sm text-red-600'>{error}</p> : null}
            <DuelLobbySettingsModal
                open={isHost && settingsOpen}
                config={lobby.config}
                error={error}
                onClose={() => setSettingsOpen(false)}
                onChangeConfig={changeConfig}
            />
            <div className='flex justify-between gap-2'>
                <button type='button' onClick={onLeave} className='cursor-pointer rounded-full border px-4 py-2'>
                    Leave
                </button>
                {isHost ? (
                    <button
                        type='button'
                        disabled={!canStart}
                        onClick={onStart}
                        className='cursor-pointer rounded-full bg-pink-500 px-4 py-2 text-white disabled:opacity-40'
                    >
                        Start
                    </button>
                ) : (
                    <p className='self-center text-sm text-zinc-500'>Waiting for the host</p>
                )}
            </div>
        </motion.div>
    )
}
