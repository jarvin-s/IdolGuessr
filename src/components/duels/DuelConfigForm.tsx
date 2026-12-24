'use client'

import { useEffect, useState } from 'react'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import GroupFilterModal from '@/components/filters/GroupFilterModal'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import { defaultMaxGuesses, guessOptionsFor } from '@/lib/duels/config'
import { getSongGroups, type SongGroup } from '@/lib/song'
import { loadGroups } from '@/utils/musicStorage'
import { IMAGE_MODE_LABELS, type ImageMode } from '@/utils/difficulty'
import { formatGenFilter, INFINITE_GEN_OPTIONS } from '@/utils/genFilter'
import type { DuelConfig, DuelGameMode, DuelGroup } from '@/lib/duels/types'

const GROUPS: DropdownOption<DuelGroup>[] = [
    { value: 'both', label: 'Both' },
    { value: 'boy-group', label: 'Boy groups' },
    { value: 'girl-group', label: 'Girl groups' },
]

const MODES: DropdownOption<DuelGameMode>[] = [
    { value: 'visual', label: 'Visual' },
    { value: 'classic', label: 'Classic' },
    { value: 'song', label: 'Song' },
]

const IMAGE_MODES: DropdownOption<ImageMode>[] = (['pixelated', 'zoom'] as ImageMode[]).map((mode) => ({
    value: mode,
    label: IMAGE_MODE_LABELS[mode],
}))

function formatSongGroups(selected: string[]): string {
    if (selected.length === 0) return 'All groups'
    if (selected.length === 1) return selected[0]
    return `${selected.length} groups`
}

export default function DuelConfigForm({
    value,
    onChange,
    disabled = false,
    lockVisual = false,
}: {
    value: DuelConfig
    onChange: (config: DuelConfig) => void
    disabled?: boolean
    lockVisual?: boolean
}) {
    const classic = !lockVisual && value.game_mode === 'classic'
    const song = !lockVisual && value.game_mode === 'song'
    const modes = lockVisual
        ? MODES.map((mode) =>
              mode.value === 'visual' ? mode : { ...mode, disabled: true, badge: 'Party' }
          )
        : MODES
    const [filterOpen, setFilterOpen] = useState(false)
    const [songGroups, setSongGroups] = useState<SongGroup[]>([])

    useEffect(() => {
        if (!song) return
        let cancelled = false
        void getSongGroups()
            .then((groups) => {
                if (!cancelled) setSongGroups(groups)
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [song])

    return (
        <div className='space-y-4 text-left'>
            <div className='grid grid-cols-2 gap-3'>
                <Dropdown
                    label='Game mode'
                    options={modes}
                    value={lockVisual ? 'visual' : value.game_mode}
                    onChange={(game_mode) => {
                        const nextGroups =
                            game_mode === 'song' && value.song_groups.length === 0
                                ? loadGroups('song')
                                : value.song_groups
                        onChange({
                            ...value,
                            game_mode,
                            song_groups: nextGroups,
                            max_guesses: (guessOptionsFor(game_mode) as readonly number[]).includes(
                                value.max_guesses
                            )
                                ? value.max_guesses
                                : defaultMaxGuesses(game_mode),
                        })
                    }}
                    disabled={disabled}
                />
                {song ? (
                    <div>
                        <p className='mb-1 text-sm font-medium text-gray-700 dark:text-zinc-300'>Groups</p>
                        <button
                            type='button'
                            disabled={disabled}
                            onClick={() => setFilterOpen(true)}
                            className='flex h-[42px] w-full cursor-pointer items-center justify-between rounded-md border border-gray-300 bg-white px-3 text-left text-sm font-medium text-gray-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100'
                        >
                            <span className='truncate'>{formatSongGroups(value.song_groups)}</span>
                        </button>
                    </div>
                ) : (
                    <Dropdown
                        label='Group'
                        options={GROUPS}
                        value={value.group}
                        onChange={(group) => onChange({ ...value, group })}
                        disabled={disabled}
                    />
                )}
                {classic || song ? null : (
                    <Dropdown
                        label='Image style'
                        options={IMAGE_MODES}
                        value={value.image_mode}
                        onChange={(image_mode) => onChange({ ...value, image_mode })}
                        disabled={disabled}
                    />
                )}
                {song ? null : (
                    <Dropdown
                        multiple
                        label='Generation'
                        options={INFINITE_GEN_OPTIONS}
                        value={value.gens}
                        summary={formatGenFilter(value.gens)}
                        onChange={(gens) => onChange({ ...value, gens: [...gens].sort((a, b) => a - b) })}
                        disabled={disabled}
                    />
                )}
            </div>
            <p className='text-xs text-gray-500 dark:text-zinc-400'>
                {song
                    ? `Song rounds use five clip stages. A wrong guess or skip unlocks a longer clip. Solving earlier scores more. The first correct answer starts a ${PRESSURE_SECONDS} second timer.`
                    : classic
                      ? `Classic has no guess limit. Fewer guesses and a faster solve score more. The first correct answer starts a ${PRESSURE_SECONDS} second timer.`
                      : `Visual rounds keep a guess limit. The first correct answer starts a ${PRESSURE_SECONDS} second timer. Duels has no hints or skips.`}
            </p>
            {song ? (
                <GroupFilterModal
                    game='song'
                    open={filterOpen}
                    options={songGroups}
                    selected={value.song_groups}
                    onClose={() => setFilterOpen(false)}
                    onConfirm={(groups) => {
                        setFilterOpen(false)
                        onChange({ ...value, song_groups: groups })
                    }}
                />
            ) : null}
        </div>
    )
}
