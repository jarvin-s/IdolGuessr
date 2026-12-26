'use client'

import { AnimatePresence, motion } from 'motion/react'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import {
    DUEL_MAX_PLAYERS,
    DUEL_MIN_PLAYERS,
    DUEL_PRESSURE_SECOND_OPTIONS,
    DUEL_ROUND_SECOND_OPTIONS,
    guessOptionsFor,
} from '@/lib/duels/config'
import type {
    DuelConfig,
    DuelMaxGuesses,
    DuelPressureSeconds,
    DuelRoundSeconds,
} from '@/lib/duels/types'
import PinkButton from '../ui/PinkButton'

const PLAYER_OPTIONS: DropdownOption<number>[] = Array.from(
    { length: DUEL_MAX_PLAYERS - DUEL_MIN_PLAYERS + 1 },
    (_, index) => {
        const count = DUEL_MIN_PLAYERS + index
        return { value: count, label: String(count) }
    }
)

const ROUND_OPTIONS: DropdownOption<DuelRoundSeconds>[] = [
    { value: 0, label: 'No timer' },
    ...DUEL_ROUND_SECOND_OPTIONS.map((seconds) => ({
        value: seconds,
        label: `${seconds} seconds`,
    })),
]

const PRESSURE_OPTIONS: DropdownOption<DuelPressureSeconds>[] = DUEL_PRESSURE_SECOND_OPTIONS.map(
    (seconds) => ({
        value: seconds,
        label: `${seconds} seconds`,
    })
)

export default function DuelPartySettingsModal({
    open,
    config,
    playerCount,
    error,
    onClose,
    onChangeConfig,
}: {
    open: boolean
    config: DuelConfig
    playerCount: number
    error?: string
    onClose: () => void
    onChangeConfig: (config: DuelConfig) => void
}) {
    const playerOptions = PLAYER_OPTIONS.map((option) => ({
        ...option,
        disabled: option.value < playerCount,
    }))
    const classic = config.game_mode === 'classic'
    const song = config.game_mode === 'encore'
    const hideGuesses = classic || song
    const guessOptions: DropdownOption<DuelMaxGuesses>[] = guessOptionsFor(config.game_mode).map(
        (guesses) => ({
            value: guesses,
            label: String(guesses),
        })
    )

    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    key='duel-party-settings'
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
                            className='relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 text-center shadow-xl sm:p-6 dark:bg-zinc-900'
                            role='dialog'
                            aria-modal='true'
                            aria-labelledby='duel-party-settings-title'
                        >
                            <button
                                type='button'
                                onClick={onClose}
                                className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                aria-label='Close party settings'
                            >
                                <svg className='h-4 w-4 text-gray-600 dark:text-zinc-400' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
                                </svg>
                            </button>
                            <h2 id='duel-party-settings-title' className='text-2xl font-bold'>
                                Party settings
                            </h2>
                            <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                                The player cap applies right away. Timer settings apply when the match starts.
                            </p>
                            <div className='mt-6 space-y-4 text-left'>
                                <Dropdown
                                    label='Max players'
                                    options={playerOptions}
                                    value={config.max_players}
                                    onChange={(max_players) => onChangeConfig({ ...config, max_players })}
                                />
                                <div className='grid grid-cols-2 gap-3'>
                                    <Dropdown
                                        label='Round length'
                                        options={ROUND_OPTIONS}
                                        value={config.round_seconds}
                                        onChange={(round_seconds) => onChangeConfig({ ...config, round_seconds })}
                                    />
                                    <Dropdown
                                        label='After correct guess'
                                        options={PRESSURE_OPTIONS}
                                        value={config.pressure_seconds}
                                        onChange={(pressure_seconds) =>
                                            onChangeConfig({ ...config, pressure_seconds })
                                        }
                                    />
                                </div>
                                {hideGuesses ? null : (
                                    <Dropdown
                                        label='Guesses'
                                        options={guessOptions}
                                        value={config.max_guesses}
                                        onChange={(max_guesses) => onChangeConfig({ ...config, max_guesses })}
                                    />
                                )}
                                <p className='text-xs text-gray-500 dark:text-zinc-400'>
                                    {song
                                        ? `Encore uses five clip stages. The clip you solve on sets the score, and leftover time only breaks ties on the same clip. No timer waits until the first correct answer. That answer starts a ${config.pressure_seconds} second timer, and those ${config.pressure_seconds} seconds always apply.`
                                        : `No timer waits until the first correct answer. That answer starts a ${config.pressure_seconds} second timer, and those ${config.pressure_seconds} seconds always apply.`}
                                </p>
                            </div>
                            {error ? <p className='mt-3 text-sm text-red-600'>{error}</p> : null}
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
