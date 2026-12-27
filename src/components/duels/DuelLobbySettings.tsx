'use client'

import { AnimatePresence, motion } from 'motion/react'
import DuelConfigForm from '@/components/duels/DuelConfigForm'
import { LobbySectionLabel } from '@/components/duels/DuelLobbyInvite'
import MaskIcon from '@/components/icons/MaskIcon'
import EncoreIcon from '@/components/icons/EncoreIcon'
import UnshuffledIcon from '@/components/icons/UnshuffledIcon'
import { IMAGE_MODE_LABELS } from '@/utils/difficulty'
import { formatGenFilter } from '@/utils/genFilter'
import type { DuelConfig } from '@/lib/duels/types'
import type { ReactNode } from 'react'
import PinkButton from '../ui/PinkButton'

const GROUP_LABELS = {
    both: 'Both',
    'boy-group': 'Boy groups',
    'girl-group': 'Girl groups',
} as const
const MODE_LABELS = {
    visual: 'Visual',
    classic: 'Classic',
    unshuffled: 'Unshuffled',
    encore: 'Encore',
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
    const edit = isHost ? onOpen : undefined
    const song = config.game_mode === 'encore'
    const popular = song && config.encore_pool === 'popular'
    const selectedGroups = popular
        ? []
        : song
          ? config.encore_groups
          : config.groups
    const modeLabel =
        config.game_mode === 'classic' || song
            ? MODE_LABELS[config.game_mode]
            : `${MODE_LABELS[config.game_mode]} · ${IMAGE_MODE_LABELS[config.image_mode]}`

    return (
        <div className='min-w-0'>
            <div className='flex items-center justify-between gap-3'>
                <LobbySectionLabel icon='/icons/settings.svg'>
                    Game settings
                </LobbySectionLabel>
                {isHost ? null : (
                    <p className='text-xs text-gray-400 dark:text-zinc-500'>
                        Set by the host
                    </p>
                )}
            </div>
            <div className='mt-2.5 flex flex-wrap gap-2'>
                <SettingPill
                    label='Game mode'
                    value={modeLabel}
                    icon={<ModeIcon mode={config.game_mode} />}
                    onClick={edit}
                />
                {popular ? null : (
                    <>
                        <SettingPill
                            label='Group type'
                            value={GROUP_LABELS[config.group]}
                            icon={<MaskIcon src='/icons/people.svg' size={16} />}
                            onClick={edit}
                        />
                        <SettingPill
                            label='Generation'
                            value={formatGenFilter(config.gens)}
                            icon={<StarIcon />}
                            onClick={edit}
                        />
                    </>
                )}
                {popular ? (
                    <SettingPill
                        label='Songs'
                        value='Top 100 popular'
                        icon={<EncoreIcon size={16} />}
                        onClick={edit}
                    />
                ) : null}
                {selectedGroups.length > 0 ? (
                    <SettingPill
                        label='Groups'
                        value={
                            selectedGroups.length === 1
                                ? selectedGroups[0]
                                : `${selectedGroups.length} groups`
                        }
                        icon={<MaskIcon src='/icons/people.svg' size={16} />}
                        onClick={edit}
                    />
                ) : null}
                <SettingPill
                    label='Players'
                    value={`${playerCount} ${playerCount === 1 ? 'player' : 'players'}`}
                    icon={<MaskIcon src='/icons/person.svg' size={16} />}
                />
            </div>
        </div>
    )
}

function SettingPill({
    label,
    value,
    icon,
    active = false,
    onClick,
}: {
    label: string
    value: string
    icon: ReactNode
    active?: boolean
    onClick?: () => void
}) {
    const tone = active
        ? 'border-pink-600 bg-pink-600/10 text-pink-600 dark:border-pink-500/70 dark:bg-pink-500/10 dark:text-pink-400'
        : 'border-black/10 bg-white text-gray-800 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100'
    const hover = onClick
        ? active
            ? 'group-hover:bg-pink-600/15 dark:group-hover:bg-pink-500/15'
            : 'group-hover:border-pink-600/50 group-hover:bg-gray-50 dark:group-hover:border-pink-500/50 dark:group-hover:bg-zinc-900'
        : ''

    const chip = (
        <span
            className={`flex max-w-full items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${tone} ${hover}`}
        >
            <span
                className={`flex shrink-0 ${active ? '' : 'text-gray-400 dark:text-zinc-500'}`}
            >
                {icon}
            </span>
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

    if (!onClick) return <div className='max-w-full min-w-0'>{chip}</div>

    return (
        <button
            type='button'
            onClick={onClick}
            className='group max-w-full min-w-0 cursor-pointer rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600'
            aria-label={`Edit ${label}: ${value}`}
        >
            {chip}
        </button>
    )
}

function ModeIcon({ mode }: { mode: DuelConfig['game_mode'] }) {
    if (mode === 'unshuffled') return <UnshuffledIcon size={16} />
    if (mode === 'encore') return <EncoreIcon size={16} />
    if (mode === 'visual') return <MaskIcon src='/icons/image.svg' size={16} />
    return (
        <svg
            className='h-4 w-4'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            aria-hidden
        >
            <rect x='3.5' y='3.5' width='7' height='7' rx='1.5' />
            <rect x='13.5' y='3.5' width='7' height='7' rx='1.5' />
            <rect x='3.5' y='13.5' width='7' height='7' rx='1.5' />
            <rect x='13.5' y='13.5' width='7' height='7' rx='1.5' />
        </svg>
    )
}

function StarIcon() {
    return (
        <svg
            className='h-4 w-4'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden
        >
            <path d='M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z' />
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
                            <PinkButton
                                onClick={onClose}
                                className='mt-5 w-[150px]'
                            >
                                Done
                            </PinkButton>
                        </motion.div>
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
