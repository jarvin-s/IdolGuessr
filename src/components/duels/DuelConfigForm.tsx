'use client'

import { useEffect, useMemo, useState } from 'react'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import GroupFilterModal from '@/components/filters/GroupFilterModal'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import { defaultMaxGuesses, guessOptionsFor, pressureSecondsFor } from '@/lib/duels/config'
import { getEncoreGroups, type EncoreGroup } from '@/lib/encore'
import { filterEncoreGroups } from '@/lib/encoreFilter'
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
    { value: 'encore', label: 'Encore' },
]

const IMAGE_MODES: DropdownOption<ImageMode>[] = (['pixelated', 'zoom'] as ImageMode[]).map((mode) => ({
    value: mode,
    label: IMAGE_MODE_LABELS[mode],
}))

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
    const song = !lockVisual && value.game_mode === 'encore'
    const pressureSeconds = lockVisual ? PRESSURE_SECONDS : pressureSecondsFor(value)
    const modes = lockVisual
        ? MODES.map((mode) =>
              mode.value === 'visual' ? mode : { ...mode, disabled: true, badge: 'Party' }
          )
        : MODES
    const [encoreGroups, setEncoreGroups] = useState<EncoreGroup[]>([])
    const [groupsOpen, setGroupsOpen] = useState(false)
    const [groupsFailed, setGroupsFailed] = useState(false)

    useEffect(() => {
        if (!song) return
        let cancelled = false
        getEncoreGroups()
            .then((rows) => {
                if (!cancelled) {
                    setEncoreGroups(rows)
                    setGroupsFailed(false)
                }
            })
            .catch(() => {
                if (!cancelled) setGroupsFailed(true)
            })
        return () => {
            cancelled = true
        }
    }, [song])

    const visibleEncoreGroups = useMemo(
        () =>
            filterEncoreGroups(encoreGroups, {
                group: value.group,
                gens: value.gens,
            }),
        [encoreGroups, value.group, value.gens]
    )

    useEffect(() => {
        if (!song || groupsFailed || encoreGroups.length === 0) return
        if (value.encore_groups.length === 0) return
        const allowed = new Set(visibleEncoreGroups.map((group) => group.name))
        const next = value.encore_groups.filter((name) => allowed.has(name))
        if (next.length === value.encore_groups.length) return
        onChange({ ...value, encore_groups: next })
    }, [song, groupsFailed, encoreGroups.length, visibleEncoreGroups, value, onChange])

    const groupLabel =
        value.encore_groups.length === 0
            ? 'All groups'
            : value.encore_groups.length === 1
              ? value.encore_groups[0]
              : `${value.encore_groups.length} groups`

    return (
        <div className='space-y-4 text-left'>
            <div className='grid grid-cols-2 gap-3'>
                <Dropdown
                    label='Game mode'
                    options={modes}
                    value={lockVisual ? 'visual' : value.game_mode}
                    onChange={(game_mode) => {
                        onChange({
                            ...value,
                            game_mode,
                            encore_groups: value.encore_groups,
                            max_guesses: (guessOptionsFor(game_mode) as readonly number[]).includes(
                                value.max_guesses
                            )
                                ? value.max_guesses
                                : defaultMaxGuesses(game_mode),
                        })
                    }}
                    disabled={disabled}
                />
                <Dropdown
                    label='Group'
                    options={GROUPS}
                    value={value.group}
                    onChange={(group) => onChange({ ...value, group, encore_groups: [] })}
                    disabled={disabled}
                />
                {classic || song ? null : (
                    <Dropdown
                        label='Image style'
                        options={IMAGE_MODES}
                        value={value.image_mode}
                        onChange={(image_mode) => onChange({ ...value, image_mode })}
                        disabled={disabled}
                    />
                )}
                <Dropdown
                    multiple
                    label='Generation'
                    options={INFINITE_GEN_OPTIONS}
                    value={value.gens}
                    summary={formatGenFilter(value.gens)}
                    onChange={(gens) =>
                        onChange({
                            ...value,
                            gens: [...gens].sort((a, b) => a - b),
                            encore_groups: [],
                        })
                    }
                    disabled={disabled}
                />
            </div>
            {song ? (
                <div>
                    <span className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Groups
                    </span>
                    <button
                        type='button'
                        onClick={() => setGroupsOpen(true)}
                        disabled={disabled}
                        className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                    >
                        <span className='truncate'>{groupLabel}</span>
                        <span className='text-sm text-gray-500 dark:text-zinc-400'>
                            Change
                        </span>
                    </button>
                    <GroupFilterModal
                        game='encore'
                        open={groupsOpen}
                        options={visibleEncoreGroups}
                        selected={value.encore_groups}
                        emptyMessage={
                            groupsFailed
                                ? 'Could not load the groups.'
                                : 'Loading groups…'
                        }
                        onClose={() => setGroupsOpen(false)}
                        onConfirm={(groups) => {
                            const allowed = new Set(
                                visibleEncoreGroups.map((group) => group.name)
                            )
                            onChange({
                                ...value,
                                encore_groups: groups.filter((name) =>
                                    allowed.has(name)
                                ),
                            })
                            setGroupsOpen(false)
                        }}
                    />
                </div>
            ) : null}
            <p className='text-xs text-gray-500 dark:text-zinc-400'>
                {song
                    ? `Encore rounds use five clip stages. A wrong guess or skip unlocks a longer clip. The clip you solve on sets the score, and leftover time only breaks ties on the same clip. The first correct answer starts a ${pressureSeconds} second timer.`
                    : classic
                      ? `Classic has no guess limit. Fewer guesses and a faster solve score more. The first correct answer starts a ${pressureSeconds} second timer.`
                      : `Visual rounds keep a guess limit. The first correct answer starts a ${pressureSeconds} second timer. Duels has no hints or skips.`}
            </p>
        </div>
    )
}
