'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import GroupFilterModal from '@/components/filters/GroupFilterModal'
import PinkButton from '@/components/ui/PinkButton'
import type { EncoreGroup } from '@/lib/encore'
import { filterEncoreGroups } from '@/lib/encoreFilter'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    INFINITE_GEN_OPTIONS,
    INFINITE_GEN_VALUES,
} from '@/utils/genFilter'
import type { EncoreGroupType } from '@/utils/musicStorage'

const GROUP_OPTIONS: { value: EncoreGroupType; label: string }[] = [
    { value: 'both', label: 'Both' },
    { value: 'boy-group', label: 'Boy groups' },
    { value: 'girl-group', label: 'Girl groups' },
]

export interface EncoreFilterValue {
    groups: string[]
    group: EncoreGroupType
    gens: number[]
}

interface EncoreFilterModalProps {
    open: boolean
    options: EncoreGroup[]
    value: EncoreFilterValue
    onClose: () => void
    onConfirm: (value: EncoreFilterValue) => void
}

function formatGroupSelection(selected: string[]): string {
    if (selected.length === 0) return 'All groups'
    if (selected.length === 1) return selected[0]
    return `${selected.length} groups`
}

export default function EncoreFilterModal({
    open,
    options,
    value,
    onClose,
    onConfirm,
}: EncoreFilterModalProps) {
    const [groups, setGroups] = useState<string[]>(value.groups)
    const [group, setGroup] = useState<EncoreGroupType>(value.group)
    const [gens, setGens] = useState<number[]>(
        value.gens.length > 0 ? value.gens : DEFAULT_INFINITE_GEN_FILTER
    )
    const [groupsOpen, setGroupsOpen] = useState(false)
    const [groupOpen, setGroupOpen] = useState(false)
    const [genOpen, setGenOpen] = useState(false)
    const groupRef = useRef<HTMLDivElement>(null)
    const genRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        setGroups(value.groups)
        setGroup(value.group)
        setGens(
            value.gens.length > 0
                ? [...value.gens].sort((left, right) => left - right)
                : DEFAULT_INFINITE_GEN_FILTER
        )
        setGroupsOpen(false)
        setGroupOpen(false)
        setGenOpen(false)
    }, [open, value.groups, value.group, value.gens])

    useEffect(() => {
        if (!groupOpen && !genOpen) return
        const close = (event: MouseEvent) => {
            const target = event.target as Node
            if (groupOpen && !groupRef.current?.contains(target)) {
                setGroupOpen(false)
            }
            if (genOpen && !genRef.current?.contains(target)) {
                setGenOpen(false)
            }
        }
        document.addEventListener('mousedown', close)
        return () => document.removeEventListener('mousedown', close)
    }, [groupOpen, genOpen])

    const visibleGroups = useMemo(
        () => filterEncoreGroups(options, { group, gens }),
        [options, group, gens]
    )
    const visibleNames = useMemo(
        () => new Set(visibleGroups.map((option) => option.name)),
        [visibleGroups]
    )
    const selectedVisible = groups.filter((name) => visibleNames.has(name))

    if (!open) return null

    const groupLabel =
        GROUP_OPTIONS.find((option) => option.value === group)?.label ?? 'Both'
    const genLabel =
        gens.length === INFINITE_GEN_VALUES.length
            ? 'All Gens'
            : gens.map((gen) => `Gen ${gen}`).join(', ')

    const toggleGen = (gen: number) => {
        setGens((current) => {
            if (current.includes(gen)) {
                if (current.length === 1) return current
                return current.filter((item) => item !== gen)
            }
            return [...current, gen].sort((left, right) => left - right)
        })
    }

    return (
        <>
            <div className='fixed inset-0 z-[600] overflow-y-auto bg-black/40 p-4'>
                <div className='flex min-h-full items-center justify-center'>
                    <div
                        className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-10 text-left shadow-xl dark:bg-zinc-900'
                        role='dialog'
                        aria-modal='true'
                        aria-labelledby='encore-filter-title'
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
                            id='encore-filter-title'
                            className='text-center text-xl font-bold uppercase md:text-2xl'
                        >
                            Filters
                        </h2>
                        <p className='mt-2 mb-6 text-center text-sm text-gray-500 dark:text-zinc-400'>
                            Only play songs from the groups you choose.
                        </p>

                        <div className='mb-4'>
                            <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                                Groups
                            </label>
                            <button
                                type='button'
                                onClick={() => setGroupsOpen(true)}
                                className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                            >
                                <span className='truncate'>
                                    {formatGroupSelection(selectedVisible)}
                                </span>
                                <span className='text-sm text-gray-500 dark:text-zinc-400'>
                                    Change
                                </span>
                            </button>
                        </div>

                        <div className='mb-4'>
                            <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                                Group type
                            </label>
                            <div ref={groupRef} className='relative'>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setGroupOpen((openMenu) => !openMenu)
                                        setGenOpen(false)
                                    }}
                                    className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                                    aria-expanded={groupOpen}
                                >
                                    <span>{groupLabel}</span>
                                    <ChevronDownIcon
                                        className={`h-5 w-5 transition-transform ${groupOpen ? 'rotate-180' : ''}`}
                                    />
                                </button>
                                {groupOpen && (
                                    <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                        {GROUP_OPTIONS.map((option) => (
                                            <button
                                                key={option.value}
                                                type='button'
                                                onClick={() => {
                                                    setGroup(option.value)
                                                    setGroupOpen(false)
                                                }}
                                                className={`w-full cursor-pointer px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800 ${
                                                    group === option.value
                                                        ? 'bg-gray-100 dark:bg-zinc-800'
                                                        : ''
                                                }`}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className='mb-6'>
                            <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                                Generation
                            </label>
                            <div ref={genRef} className='relative'>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setGenOpen((openMenu) => !openMenu)
                                        setGroupOpen(false)
                                    }}
                                    className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                                    aria-expanded={genOpen}
                                >
                                    <span>{genLabel}</span>
                                    <ChevronDownIcon
                                        className={`h-5 w-5 transition-transform ${genOpen ? 'rotate-180' : ''}`}
                                    />
                                </button>
                                {genOpen && (
                                    <div className='mt-1 max-h-40 w-full overflow-y-auto border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                        {INFINITE_GEN_OPTIONS.map((option) => (
                                            <button
                                                key={option.value}
                                                type='button'
                                                onClick={() =>
                                                    toggleGen(option.value)
                                                }
                                                className='flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800'
                                            >
                                                <span
                                                    className={`flex h-5 w-5 items-center justify-center border-2 ${
                                                        gens.includes(
                                                            option.value
                                                        )
                                                            ? 'border-black bg-black dark:border-white dark:bg-white'
                                                            : 'border-gray-300 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                                                    }`}
                                                >
                                                    {gens.includes(
                                                        option.value
                                                    ) && (
                                                        <CheckIcon className='h-3 w-3 text-white dark:text-black' />
                                                    )}
                                                </span>
                                                <span>{option.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className='flex justify-center'>
                            <PinkButton
                                onClick={() =>
                                    onConfirm({
                                        groups: selectedVisible,
                                        group,
                                        gens,
                                    })
                                }
                                disabled={
                                    gens.length === 0 ||
                                    visibleGroups.length === 0
                                }
                                className='w-[200px]'
                            >
                                Confirm
                            </PinkButton>
                        </div>
                    </div>
                </div>
            </div>
            <GroupFilterModal
                game='encore'
                open={groupsOpen}
                options={visibleGroups}
                selected={selectedVisible}
                onClose={() => setGroupsOpen(false)}
                onConfirm={(next) => {
                    setGroups(next.filter((name) => visibleNames.has(name)))
                    setGroupsOpen(false)
                }}
            />
        </>
    )
}

function ChevronDownIcon({ className }: { className?: string }) {
    return (
        <svg
            xmlns='http://www.w3.org/2000/svg'
            className={className}
            viewBox='0 0 20 20'
            fill='currentColor'
        >
            <path
                fillRule='evenodd'
                d='M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z'
                clipRule='evenodd'
            />
        </svg>
    )
}

function CheckIcon({ className }: { className?: string }) {
    return (
        <svg
            xmlns='http://www.w3.org/2000/svg'
            className={className}
            viewBox='0 0 20 20'
            fill='currentColor'
        >
            <path
                fillRule='evenodd'
                d='M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z'
                clipRule='evenodd'
            />
        </svg>
    )
}
