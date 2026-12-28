'use client'

import { useEffect, useMemo, useState } from 'react'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import GroupFilterModal from '@/components/filters/GroupFilterModal'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import { defaultMaxGuesses, guessOptionsFor, pressureSecondsFor } from '@/lib/duels/config'
import { getClassicPool } from '@/lib/classic'
import { getEncoreGroups, type EncoreGroup } from '@/lib/encore'
import { filterEncoreGroups } from '@/lib/encoreFilter'
import { getVisualGroups, type VisualGroup } from '@/lib/visualGroups'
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

function formatGroupSelection(groups: string[]) {
    if (groups.length === 0) return 'All groups'
    if (groups.length === 1) return groups[0]
    return `${groups.length} groups`
}

function matchesCategory(
    category: string,
    group: DuelGroup
) {
    if (group === 'both') return true
    return category === group || category === 'mixed-group'
}

function classicGroupsFromPool(
    idols: Array<{ groupName: string; groupCategory: string }>
): VisualGroup[] {
    const counts = new Map<string, VisualGroup>()
    for (const idol of idols) {
        const name = idol.groupName.trim()
        if (!name) continue
        const current = counts.get(name)
        if (current) {
            current.idolCount += 1
            continue
        }
        counts.set(name, {
            name,
            idolCount: 1,
            category: idol.groupCategory,
        })
    }
    return [...counts.values()].sort((left, right) => left.name.localeCompare(right.name))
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
    const song = !lockVisual && value.game_mode === 'encore'
    const popular = song && value.encore_pool === 'popular'
    const visual = !classic && !song
    const pressureSeconds = lockVisual ? PRESSURE_SECONDS : pressureSecondsFor(value)
    const modes = lockVisual
        ? MODES.map((mode) =>
              mode.value === 'visual' ? mode : { ...mode, disabled: true, badge: 'Party' }
          )
        : MODES
    const [encoreGroups, setEncoreGroups] = useState<EncoreGroup[]>([])
    const [idolGroups, setIdolGroups] = useState<VisualGroup[]>([])
    const [groupsOpen, setGroupsOpen] = useState(false)
    const [groupsFailed, setGroupsFailed] = useState(false)
    const [idolGroupsFailed, setIdolGroupsFailed] = useState(false)
    const [idolGroupsLoaded, setIdolGroupsLoaded] = useState(false)
    const specificGroups = !song && value.groups.length > 0

    useEffect(() => {
        if (!song) return
        let cancelled = false
        setEncoreGroups([])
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

    useEffect(() => {
        if (song) return
        let cancelled = false
        setIdolGroupsLoaded(false)
        const load = classic
            ? getClassicPool().then(classicGroupsFromPool)
            : getVisualGroups()
        load
            .then((rows) => {
                if (cancelled) return
                setIdolGroups(rows)
                setIdolGroupsFailed(false)
                setIdolGroupsLoaded(true)
            })
            .catch(() => {
                if (cancelled) return
                setIdolGroupsFailed(true)
                setIdolGroupsLoaded(true)
            })
        return () => {
            cancelled = true
        }
    }, [song, classic])

    const visibleEncoreGroups = useMemo(
        () =>
            filterEncoreGroups(encoreGroups, {
                group: value.group,
                gens: value.gens,
            }),
        [encoreGroups, value.group, value.gens]
    )

    const visibleIdolGroups = useMemo(
        () => idolGroups.filter((group) => matchesCategory(group.category, value.group)),
        [idolGroups, value.group]
    )

    useEffect(() => {
        if (!song || popular || groupsFailed || encoreGroups.length === 0) return
        if (value.encore_groups.length === 0) return
        const allowed = new Set(visibleEncoreGroups.map((group) => group.name))
        const next = value.encore_groups.filter((name) => allowed.has(name))
        if (next.length === value.encore_groups.length) return
        onChange({ ...value, encore_groups: next })
    }, [song, popular, groupsFailed, encoreGroups.length, visibleEncoreGroups, value, onChange])

    useEffect(() => {
        if (song || idolGroupsFailed || !idolGroupsLoaded || idolGroups.length === 0) return
        if (value.groups.length === 0) return
        const allowed = new Set(visibleIdolGroups.map((group) => group.name))
        const next = value.groups.filter((name) => allowed.has(name))
        if (next.length === value.groups.length) return
        onChange({ ...value, groups: next })
    }, [
        song,
        idolGroupsFailed,
        idolGroupsLoaded,
        idolGroups.length,
        visibleIdolGroups,
        value,
        onChange,
    ])

    const encoreGroupLabel = formatGroupSelection(value.encore_groups)
    const idolGroupLabel = formatGroupSelection(value.groups)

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
                            encore_pool: game_mode === 'encore' ? value.encore_pool : 'all',
                            groups: value.groups,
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
                    label='Group type'
                    options={GROUPS}
                    value={value.group}
                    onChange={(group) =>
                        onChange({
                            ...value,
                            group,
                            encore_groups: [],
                            groups: [],
                        })
                    }
                    disabled={disabled || specificGroups || popular}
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
                    disabled={disabled || specificGroups || popular}
                />
            </div>
            {song ? (
                <div className='space-y-4'>
                    <div>
                        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                            <label
                                className={disabled
                                    ? 'flex cursor-not-allowed items-center gap-2 text-sm font-medium text-gray-700 opacity-50 dark:text-zinc-300'
                                    : 'flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700 dark:text-zinc-300'}
                            >
                                <input
                                    type='checkbox'
                                    checked={popular}
                                    onChange={(event) => {
                                        setGroupsOpen(false)
                                        onChange({
                                            ...value,
                                            encore_pool: event.target.checked
                                                ? 'popular'
                                                : 'all',
                                        })
                                    }}
                                    disabled={disabled}
                                    className='h-4 w-4 accent-pink-600 disabled:cursor-not-allowed'
                                />
                                Top 100 popular songs
                            </label>
                            <a
                                href='/encore/top-100'
                                target='_blank'
                                rel='noopener noreferrer'
                                className='text-sm font-medium text-pink-600 underline-offset-2 hover:underline dark:text-pink-400'
                            >
                                See Top 100
                            </a>
                        </div>
                        {popular ? (
                            <p className='mt-2 text-xs text-gray-500 dark:text-zinc-400'>
                                Uses the current most popular K-pop songs.
                                Other filters are disabled.
                            </p>
                        ) : null}
                    </div>
                    <div>
                        <span className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                            Groups
                        </span>
                        <button
                            type='button'
                            onClick={() => setGroupsOpen(true)}
                            disabled={disabled || popular}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        >
                            <span className='truncate'>{encoreGroupLabel}</span>
                            <span className='text-sm text-gray-500 dark:text-zinc-400'>
                                Change
                            </span>
                        </button>
                        <GroupFilterModal
                            game='encore'
                            open={groupsOpen && !popular && !disabled}
                            options={visibleEncoreGroups}
                            selected={value.encore_groups}
                            emptyMessage={
                                groupsFailed
                                    ? 'Could not load the groups.'
                                    : 'Loading groups…'
                            }
                            onClose={() => setGroupsOpen(false)}
                            onConfirm={(groups) => {
                                if (popular || disabled) return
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
                </div>
            ) : (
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
                        <span className='truncate'>{idolGroupLabel}</span>
                        <span className='text-sm text-gray-500 dark:text-zinc-400'>
                            Change
                        </span>
                    </button>
                    {specificGroups ? (
                        <p className='mt-2 text-xs text-pink-600'>
                            Select All groups to enable group type and generation.
                        </p>
                    ) : null}
                    <GroupFilterModal
                        game={classic ? 'classic' : 'visual'}
                        open={groupsOpen}
                        options={visibleIdolGroups.map((group) => ({
                            name: group.name,
                            count: group.idolCount,
                        }))}
                        selected={value.groups}
                        emptyMessage={
                            idolGroupsFailed
                                ? 'Could not load the groups.'
                                : 'Loading groups…'
                        }
                        onClose={() => setGroupsOpen(false)}
                        onConfirm={(groups) => {
                            const allowed = new Set(
                                visibleIdolGroups.map((group) => group.name)
                            )
                            onChange({
                                ...value,
                                groups: groups.filter((name) => allowed.has(name)),
                            })
                            setGroupsOpen(false)
                        }}
                    />
                </div>
            )}
            <p className='text-xs text-gray-500 dark:text-zinc-400'>
                {song
                    ? `Encore rounds use five clip stages. A wrong guess or skip unlocks a longer clip. The clip you solve on sets the score, and leftover time only breaks ties on the same clip. The first correct answer starts a ${pressureSeconds} second timer.`
                    : classic
                      ? `Classic has no guess limit. Fewer guesses and a faster solve score more. The first correct answer starts a ${pressureSeconds} second timer.`
                      : visual
                        ? `Visual rounds keep a guess limit. The first correct answer starts a ${pressureSeconds} second timer. Duels has no hints or skips.`
                        : `Visual rounds keep a guess limit. The first correct answer starts a ${pressureSeconds} second timer. Duels has no hints or skips.`}
            </p>
        </div>
    )
}
