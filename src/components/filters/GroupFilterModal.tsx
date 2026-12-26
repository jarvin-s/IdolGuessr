'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GroupOption, MusicGame } from '@/lib/music'
import PinkButton from '@/components/ui/PinkButton'

type GroupFilterGame = 'visual' | 'classic' | MusicGame

const FILTER_COPY: Record<
    GroupFilterGame,
    { description: string; countNoun: readonly [string, string] }
> = {
    visual: {
        description: 'Only play images from groups you know.',
        countNoun: ['image', 'images'],
    },
    classic: {
        description: 'Only play idols from groups you know.',
        countNoun: ['idol', 'idols'],
    },
    unshuffled: {
        description: 'Only play songs from groups you know.',
        countNoun: ['song', 'songs'],
    },
    encore: {
        description: 'Only play songs from groups you know.',
        countNoun: ['song', 'songs'],
    },
}

interface GroupFilterModalProps {
    game: GroupFilterGame
    open: boolean
    options: GroupOption[]
    selected: string[]
    onClose: () => void
    onConfirm: (groups: string[]) => void
    emptyMessage?: string
}

export default function GroupFilterModal(props: GroupFilterModalProps) {
    if (!props.open) return null
    return <GroupFilterDialog {...props} />
}

function GroupFilterDialog({
    game,
    options,
    selected,
    onClose,
    onConfirm,
    emptyMessage = 'Could not load the groups.',
}: GroupFilterModalProps) {
    const { description, countNoun } = FILTER_COPY[game]
    const names = useMemo(() => options.map((option) => option.name), [options])
    const quickPicks = useMemo(() => {
        if (game !== 'encore') return []
        const picks: { label: string; names: string[] }[] = []
        for (const gen of [2, 3, 4, 5]) {
            const matched = options
                .filter((o) => o.gen === gen)
                .map((o) => o.name)
            if (matched.length > 0) picks.push({ label: `Gen ${gen}`, names: matched })
        }
        const categories: { key: string; label: string }[] = [
            { key: 'girl-group', label: 'Girl groups' },
            { key: 'boy-group', label: 'Boy groups' },
            { key: 'mixed-group', label: 'Co-ed' },
        ]
        for (const { key, label } of categories) {
            const matched = options
                .filter((o) => o.category === key)
                .map((o) => o.name)
            if (matched.length > 0) picks.push({ label, names: matched })
        }
        return picks
    }, [game, options])
    const [draft, setDraft] = useState<Set<string>>(() => {
        const known = selected.filter((name) => names.includes(name))
        return new Set(known.length > 0 ? known : names)
    })
    const [listPick, setListPick] = useState<string | null>(() =>
        matchingQuickPick(quickPicks, selected)
    )
    const seeded = useRef(names.length > 0)

    useEffect(() => {
        if (seeded.current || names.length === 0) return
        seeded.current = true
        const known = selected.filter((name) => names.includes(name))
        setDraft(new Set(known.length > 0 ? known : names))
        setListPick(matchingQuickPick(quickPicks, selected))
    }, [names, selected, quickPicks])

    const [query, setQuery] = useState('')
    const activePick = quickPicks.find((pick) => pick.label === listPick)
    const scoped = useMemo(() => {
        if (!activePick) return options
        const allowed = new Set(activePick.names)
        return options.filter((option) => allowed.has(option.name))
    }, [options, activePick])
    const scopedNames = useMemo(
        () => scoped.map((option) => option.name),
        [scoped]
    )

    const visible = useMemo(() => {
        const needle = query.trim().toLowerCase()
        if (!needle) return scoped
        return scoped.filter((option) =>
            option.name.toLowerCase().includes(needle)
        )
    }, [scoped, query])

    const allSelected = draft.size === names.length
    const scopedAllSelected =
        scopedNames.length > 0 && scopedNames.every((name) => draft.has(name))
    const selectedInScope = scopedNames.filter((name) => draft.has(name)).length
    const totalCount = options.reduce(
        (total, option) => total + (draft.has(option.name) ? option.count : 0),
        0
    )

    function toggle(name: string) {
        setDraft((current) => {
            const next = new Set(current)
            if (next.has(name)) next.delete(name)
            else next.add(name)
            return next
        })
    }

    function applyQuickPick(pick: { label: string; names: string[] }) {
        if (listPick === pick.label) {
            setListPick(null)
            setDraft(new Set(names))
            return
        }
        setListPick(pick.label)
        setDraft(new Set(pick.names))
    }

    function confirm() {
        if (draft.size === 0) return
        onConfirm(allSelected ? [] : names.filter((name) => draft.has(name)))
    }

    const dialog = (
        <div className='fixed inset-0 z-[700] overflow-y-auto bg-black/40 p-4'>
            <div className='flex min-h-full items-center justify-center'>
                <div
                    className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-8 dark:bg-zinc-900'
                    role='dialog'
                    aria-modal='true'
                    aria-labelledby='group-filter-title'
                >
                    <button
                        type='button'
                        onClick={onClose}
                        className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        aria-label='Close'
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
                        id='group-filter-title'
                        className='mb-1 text-center text-xl font-bold uppercase md:text-2xl'
                    >
                        Groups
                    </h2>
                    <p className='mb-4 text-center text-sm text-gray-500 dark:text-zinc-400'>
                        {description}
                    </p>

                    {quickPicks.length > 0 && (
                        <div className='mb-3 flex flex-wrap justify-center gap-1.5'>
                            {quickPicks.map((pick) => {
                                const active = listPick === pick.label
                                return (
                                    <button
                                        key={pick.label}
                                        type='button'
                                        onClick={() => applyQuickPick(pick)}
                                        className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                                            active
                                                ? 'bg-pink-600 text-white'
                                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                                        }`}
                                    >
                                        {pick.label}
                                    </button>
                                )
                            })}
                        </div>
                    )}

                    <input
                        type='search'
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder='Search groups'
                        className='w-full border-2 border-gray-200 bg-white px-3 py-2 font-medium outline-none focus:border-gray-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-500'
                    />

                    <div className='mt-2 flex items-center justify-between text-sm'>
                        <button
                            type='button'
                            onClick={() => setDraft(new Set(scopedNames))}
                            disabled={scopedAllSelected}
                            className='cursor-pointer font-medium text-pink-600 disabled:cursor-default disabled:opacity-40 dark:text-pink-400'
                        >
                            Select all
                        </button>
                        <span className='text-gray-500 dark:text-zinc-400'>
                            {selectedInScope} of {scopedNames.length} selected
                        </span>
                        <button
                            type='button'
                            onClick={() => setDraft(new Set())}
                            disabled={draft.size === 0}
                            className='cursor-pointer font-medium text-pink-600 disabled:cursor-default disabled:opacity-40 dark:text-pink-400'
                        >
                            Clear
                        </button>
                    </div>

                    <div className='mt-2 max-h-72 overflow-y-auto border-2 border-gray-200 dark:border-zinc-700'>
                        {options.length === 0 && (
                            <p className='px-3 py-4 text-center text-sm text-gray-500 dark:text-zinc-400'>
                                {emptyMessage}
                            </p>
                        )}
                        {scoped.length > 0 && visible.length === 0 && (
                            <p className='px-3 py-4 text-center text-sm text-gray-500 dark:text-zinc-400'>
                                No groups match &quot;{query.trim()}&quot;.
                            </p>
                        )}
                        {visible.map((option) => {
                            const checked = draft.has(option.name)
                            return (
                                <button
                                    key={option.name}
                                    type='button'
                                    role='checkbox'
                                    aria-checked={checked}
                                    onClick={() => toggle(option.name)}
                                    className='flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800'
                                >
                                    <span
                                        className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                                            checked
                                                ? 'border-black bg-black dark:border-white dark:bg-white'
                                                : 'border-gray-300 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                                        }`}
                                    >
                                        {checked && (
                                            <CheckIcon className='h-3 w-3 text-white dark:text-black' />
                                        )}
                                    </span>
                                    <span className='min-w-0 flex-1 truncate'>
                                        {option.name}
                                    </span>
                                    <span className='text-xs text-gray-500 dark:text-zinc-400'>
                                        {option.count}{' '}
                                        {option.count === 1
                                            ? countNoun[0]
                                            : countNoun[1]}
                                    </span>
                                </button>
                            )
                        })}
                    </div>

                    <p className='mt-2 text-center text-xs text-gray-500 dark:text-zinc-400'>
                        {totalCount}{' '}
                        {totalCount === 1 ? countNoun[0] : countNoun[1]} in your
                        selection
                    </p>

                    <div className='mt-4 flex justify-center'>
                        <PinkButton
                            onClick={confirm}
                            disabled={draft.size === 0}
                            className='w-[200px]'
                        >
                            Confirm
                        </PinkButton>
                    </div>
                </div>
            </div>
        </div>
    )

    if (typeof document === 'undefined') return dialog
    return createPortal(dialog, document.body)
}

function matchingQuickPick(
    picks: { label: string; names: string[] }[],
    selected: string[]
): string | null {
    if (selected.length === 0) return null
    const match = picks.find(
        (pick) =>
            pick.names.length === selected.length &&
            pick.names.every((name) => selected.includes(name))
    )
    return match?.label ?? null
}

function CheckIcon({ className }: { className?: string }) {
    return (
        <svg
            xmlns='http://www.w3.org/2000/svg'
            className={className}
            viewBox='0 0 20 20'
            fill='currentColor'
            aria-hidden='true'
        >
            <path
                fillRule='evenodd'
                d='M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z'
                clipRule='evenodd'
            />
        </svg>
    )
}
