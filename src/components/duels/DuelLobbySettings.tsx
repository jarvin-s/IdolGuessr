'use client'

import { AnimatePresence, motion } from 'motion/react'
import DuelConfigForm from '@/components/duels/DuelConfigForm'
import { DIFFICULTY_LABELS, IMAGE_MODE_LABELS } from '@/utils/difficulty'
import { formatGenFilter } from '@/utils/genFilter'
import type { DuelConfig } from '@/lib/duels/types'

const GROUP_LABELS = { both: 'Both', 'boy-group': 'Boy groups', 'girl-group': 'Girl groups' } as const
const MODE_LABELS = { visual: 'Visual', classic: 'Classic', unshuffled: 'Unshuffled' } as const

export function DuelLobbySummary({
    config,
    isHost,
    onOpen,
}: {
    config: DuelConfig
    isHost: boolean
    onOpen: () => void
}) {
    const rows: Array<[string, string]> = [
        ['Game mode', MODE_LABELS[config.game_mode]],
        ['Group', GROUP_LABELS[config.group]],
        ['Image style', IMAGE_MODE_LABELS[config.image_mode]],
        ['Generation', formatGenFilter(config.gens)],
        ['Difficulty', DIFFICULTY_LABELS[config.difficulty]],
    ]

    return (
        <div className='rounded-md border border-gray-200 p-3 dark:border-zinc-700'>
            <div className='mb-2 flex items-center justify-between'>
                <p className='text-xs font-bold tracking-wide uppercase'>Settings</p>
                {isHost ? (
                    <button
                        type='button'
                        onClick={onOpen}
                        className='flex cursor-pointer items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    >
                        <GearIcon />
                        Edit
                    </button>
                ) : (
                    <p className='text-xs text-zinc-500'>Set by the host</p>
                )}
            </div>
            <dl className='grid grid-cols-2 gap-x-4 gap-y-2 text-sm'>
                {rows.map(([label, value]) => (
                    <div key={label} className='min-w-0'>
                        <dt className='text-xs text-zinc-500'>{label}</dt>
                        <dd className='relative overflow-hidden font-semibold'>
                            <AnimatePresence mode='popLayout' initial={false}>
                                <motion.span
                                    key={value}
                                    initial={{ opacity: 0, y: 8, backgroundColor: 'rgba(236, 72, 153, 0.25)' }}
                                    animate={{ opacity: 1, y: 0, backgroundColor: 'rgba(236, 72, 153, 0)' }}
                                    exit={{ opacity: 0, y: -8 }}
                                    transition={{ duration: 0.25, backgroundColor: { duration: 1.2 } }}
                                    className='block truncate rounded px-1 -mx-1'
                                >
                                    {value}
                                </motion.span>
                            </AnimatePresence>
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

export default function DuelLobbySettingsModal({
    open,
    config,
    error,
    onClose,
    onChangeConfig,
}: {
    open: boolean
    config: DuelConfig
    error?: string
    onClose: () => void
    onChangeConfig: (config: DuelConfig) => void
}) {
    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    key='duel-lobby-settings'
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className='fixed inset-0 z-600 overflow-y-auto bg-black/40 px-4'
                >
                    <div className='flex min-h-full items-center justify-center py-8'>
                        <motion.div
                            initial={{ scale: 0.96, y: 8 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.96, y: 8 }}
                            transition={{ duration: 0.15 }}
                            className='relative w-full max-w-lg rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                            role='dialog'
                            aria-modal='true'
                            aria-labelledby='duel-lobby-settings-title'
                        >
                            <button
                                type='button'
                                onClick={onClose}
                                className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                aria-label='Close settings'
                            >
                                <svg className='h-4 w-4 text-gray-600 dark:text-zinc-400' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
                                </svg>
                            </button>
                            <h2 id='duel-lobby-settings-title' className='text-2xl font-bold'>
                                Lobby settings
                            </h2>
                            <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                                Changes show up for everyone in the lobby right away
                            </p>
                            <div className='mt-6'>
                                <DuelConfigForm value={config} onChange={onChangeConfig} />
                            </div>
                            {error ? <p className='mt-3 text-sm text-red-600'>{error}</p> : null}
                            <button
                                type='button'
                                onClick={onClose}
                                className='mt-5 flex w-full cursor-pointer items-center justify-center rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700'
                            >
                                Done
                            </button>
                        </motion.div>
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}

function GearIcon() {
    return (
        <svg className='h-3.5 w-3.5' fill='none' stroke='currentColor' strokeWidth={2} viewBox='0 0 24 24'>
            <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M10.3 4.3c.4-1.7 2.9-1.7 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.5 1.8 2.9 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.5 1.8-2.9 1.8-3.4 0a1.7 1.7 0 0 0-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1.1-2.6c-1.7-.5-1.7-2.9 0-3.4a1.7 1.7 0 0 0 1.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 0 0 2.5-1.1z'
            />
            <circle cx='12' cy='12' r='3' />
        </svg>
    )
}
