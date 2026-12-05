'use client'

import { AnimatePresence, motion } from 'motion/react'
import DuelConfigForm from '@/components/duels/DuelConfigForm'
import { IMAGE_MODE_LABELS } from '@/utils/difficulty'
import { formatGenFilter } from '@/utils/genFilter'
import type { DuelConfig } from '@/lib/duels/types'
import type { ReactNode } from 'react'

const GROUP_LABELS = {
    both: 'Both',
    'boy-group': 'Boy groups',
    'girl-group': 'Girl groups',
} as const
const MODE_LABELS = {
    visual: 'Visual',
    classic: 'Classic',
    unshuffled: 'Unshuffled',
} as const

export function DuelLobbySummary({
    config,
    isHost,
    playerCount,
    onOpen,
}: {
    config: DuelConfig
    isHost: boolean
    playerCount: number
    onOpen: () => void
}) {
    const rows: Array<[string, string]> = [
        ['Game mode', MODE_LABELS[config.game_mode]],
        ['Group', GROUP_LABELS[config.group]],
        ...(config.game_mode === 'classic'
            ? []
            : [
                  ['Image style', IMAGE_MODE_LABELS[config.image_mode]] as [
                      string,
                      string,
                  ],
              ]),
        ['Generation', formatGenFilter(config.gens)],
    ]

    return (
        <>
            {rows.map(([label, value]) => (
                <SettingPill
                    key={label}
                    label={label}
                    value={value}
                    onClick={isHost ? onOpen : undefined}
                />
            ))}
            <SettingPill
                label='Players'
                value={String(playerCount)}
                icon={<PersonIcon />}
            />
            {isHost ? null : (
                <p className='col-span-2 w-full text-xs text-gray-400 dark:text-zinc-500'>
                    Set by the host
                </p>
            )}
        </>
    )
}

function SettingPill({
    label,
    value,
    icon,
    onClick,
}: {
    label: string
    value: string
    icon?: ReactNode
    onClick?: () => void
}) {
    const chip = (
        <span className='flex max-w-full items-center gap-1.5 rounded-md border-2 border-pink-600 bg-white px-2.5 py-1.5 text-xs font-bold tracking-wide text-black uppercase transition-colors group-hover:bg-gray-50 sm:px-3 sm:text-sm dark:bg-zinc-800 dark:text-zinc-100 dark:group-hover:bg-zinc-700'>
            {icon}
            <span className='relative block min-w-0 overflow-hidden'>
                <AnimatePresence mode='popLayout' initial={false}>
                    <motion.span
                        key={value}
                        initial={{
                            opacity: 0,
                            y: 8,
                            backgroundColor: 'rgba(236, 72, 153, 0.28)',
                        }}
                        animate={{
                            opacity: 1,
                            y: 0,
                            backgroundColor: 'rgba(236, 72, 153, 0)',
                        }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{
                            duration: 0.25,
                            backgroundColor: { duration: 1.1 },
                        }}
                        title={value}
                        className='block truncate rounded px-0.5'
                    >
                        {value}
                    </motion.span>
                </AnimatePresence>
            </span>
        </span>
    )

    const body = (
        <>
            <span className='mb-1 block text-[10px] font-medium tracking-[0.16em] text-gray-400 uppercase dark:text-zinc-500'>
                {label}
            </span>
            {chip}
        </>
    )

    if (!onClick) return <div className='min-w-0 text-left'>{body}</div>

    return (
        <button
            type='button'
            onClick={onClick}
            className='group min-w-0 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600'
            aria-label={`Edit ${label}`}
        >
            {body}
        </button>
    )
}

function PersonIcon() {
    return (
        <svg
            className='h-3.5 w-3.5 shrink-0'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden
        >
            <circle cx='12' cy='7.5' r='3.1' />
            <path d='M5.4 19.2c.7-3.3 3.3-5.1 6.6-5.1s5.9 1.8 6.6 5.1v.6H5.4z' />
        </svg>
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
                            className='relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-md bg-white p-4 text-center shadow-xl sm:p-6 dark:bg-zinc-900'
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
                                <svg
                                    className='h-4 w-4 text-gray-600 dark:text-zinc-400'
                                    fill='none'
                                    stroke='currentColor'
                                    viewBox='0 0 24 24'
                                >
                                    <path
                                        strokeLinecap='round'
                                        strokeLinejoin='round'
                                        strokeWidth={2}
                                        d='M6 18L18 6M6 6l12 12'
                                    />
                                </svg>
                            </button>
                            <h2
                                id='duel-lobby-settings-title'
                                className='text-2xl font-bold'
                            >
                                Lobby settings
                            </h2>
                            <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                                Changes show up for everyone in the lobby right
                                away
                            </p>
                            <div className='mt-6'>
                                <DuelConfigForm
                                    value={config}
                                    onChange={onChangeConfig}
                                />
                            </div>
                            {error ? (
                                <p className='mt-3 text-sm text-red-600'>
                                    {error}
                                </p>
                            ) : null}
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
