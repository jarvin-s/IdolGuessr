'use client'

import { useEffect, useRef, useState } from 'react'
import type { ClassicGroup } from '@/lib/classic'
import type { ClassicInfiniteSettings } from '@/utils/classicInfiniteSettings'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    INFINITE_GEN_OPTIONS,
    INFINITE_GEN_VALUES,
} from '@/utils/genFilter'

const OPTIONS: Array<{ id: ClassicGroup; label: string }> = [
    { id: 'both', label: 'All groups' },
    { id: 'girl-group', label: 'Girl groups' },
    { id: 'boy-group', label: 'Boy groups' },
]

const GUESS_OPTIONS: Array<{ id: number | null; label: string }> = [
    { id: null, label: 'Unlimited' },
    { id: 4, label: '4' },
    { id: 6, label: '6' },
    { id: 8, label: '8' },
    { id: 10, label: '10' },
]

export default function ClassicFilterModal({
    open,
    value,
    gens,
    maxGuesses,
    saved,
    busy = false,
    onClose,
    onStart,
}: {
    open: boolean
    value: ClassicGroup
    gens: number[] | null
    maxGuesses: number | null
    saved: boolean
    busy?: boolean
    onClose?: () => void
    onStart: (settings: ClassicInfiniteSettings) => void
}) {
    const [selected, setSelected] = useState<ClassicGroup>(value)
    const [selectedGens, setSelectedGens] = useState<number[]>(DEFAULT_INFINITE_GEN_FILTER)
    const [guessLimit, setGuessLimit] = useState<number | null>(null)
    const [keep, setKeep] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const [genOpen, setGenOpen] = useState(false)
    const [guessOpen, setGuessOpen] = useState(false)
    const menuRef = useRef<HTMLDivElement>(null)
    const genRef = useRef<HTMLDivElement>(null)
    const guessRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        setSelected(value)
        setSelectedGens(gens && gens.length > 0 ? [...gens].sort((left, right) => left - right) : DEFAULT_INFINITE_GEN_FILTER)
        setGuessLimit(maxGuesses)
        setKeep(saved)
        setMenuOpen(false)
        setGenOpen(false)
        setGuessOpen(false)
    }, [open, value, gens, maxGuesses, saved])

    useEffect(() => {
        if (!menuOpen && !genOpen && !guessOpen) return
        const close = (event: MouseEvent) => {
            const target = event.target as Node
            if (menuOpen && !menuRef.current?.contains(target)) setMenuOpen(false)
            if (genOpen && !genRef.current?.contains(target)) setGenOpen(false)
            if (guessOpen && !guessRef.current?.contains(target)) setGuessOpen(false)
        }
        document.addEventListener('mousedown', close)
        return () => document.removeEventListener('mousedown', close)
    }, [menuOpen, genOpen, guessOpen])

    if (!open) return null

    const selectedLabel = OPTIONS.find((option) => option.id === selected)?.label ?? 'All groups'
    const guessLabel = GUESS_OPTIONS.find((option) => option.id === guessLimit)?.label ?? 'Unlimited'
    const genLabel =
        selectedGens.length === INFINITE_GEN_VALUES.length
            ? 'All Gens'
            : selectedGens.map((gen) => `Gen ${gen}`).join(', ')

    const toggleGen = (gen: number) => {
        setSelectedGens((current) => {
            if (current.includes(gen)) {
                if (current.length === 1) return current
                return current.filter((item) => item !== gen)
            }
            return [...current, gen].sort((left, right) => left - right)
        })
    }

    return (
        <div className='fixed inset-0 z-[600] overflow-y-auto bg-black/40 p-4'>
            <div className='flex min-h-full items-center justify-center'>
            <div
                className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-10 text-left shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='classic-filter-title'
            >
                {onClose && (
                    <button
                        type='button'
                        onClick={onClose}
                        className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                        aria-label='Close'
                    >
                        <CloseIcon />
                    </button>
                )}
                <h2 id='classic-filter-title' className='text-center text-xl font-bold uppercase md:text-2xl'>
                    Filters
                </h2>
                <p className='mt-2 text-center text-sm text-gray-500 dark:text-zinc-400'>
                    Choose who to guess and how many tries you get.
                </p>
                <div className='mt-6 mb-4'>
                    <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Group type
                    </label>
                    <div ref={menuRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setMenuOpen((openMenu) => !openMenu)
                                setGenOpen(false)
                                setGuessOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                            aria-expanded={menuOpen}
                        >
                            <span>{selectedLabel}</span>
                            <ChevronDownIcon className={`h-5 w-5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {menuOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                {OPTIONS.map((option) => (
                                    <button
                                        key={option.id}
                                        type='button'
                                        onClick={() => {
                                            setSelected(option.id)
                                            setMenuOpen(false)
                                        }}
                                        className={`w-full cursor-pointer px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800 ${
                                            selected === option.id ? 'bg-gray-100 dark:bg-zinc-800' : ''
                                        }`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                <div className='mb-4'>
                    <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Generation
                    </label>
                    <div ref={genRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setGenOpen((openMenu) => !openMenu)
                                setMenuOpen(false)
                                setGuessOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                            aria-expanded={genOpen}
                        >
                            <span>{genLabel}</span>
                            <ChevronDownIcon className={`h-5 w-5 transition-transform ${genOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {genOpen && (
                            <div className='mt-1 max-h-40 w-full overflow-y-auto border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                {INFINITE_GEN_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type='button'
                                        onClick={() => toggleGen(option.value)}
                                        className='flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800'
                                    >
                                        <span
                                            className={`flex h-5 w-5 items-center justify-center border-2 ${
                                                selectedGens.includes(option.value)
                                                    ? 'border-black bg-black dark:border-white dark:bg-white'
                                                    : 'border-gray-300 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                                            }`}
                                        >
                                            {selectedGens.includes(option.value) && (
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
                <div className='mb-4'>
                    <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Max guesses
                    </label>
                    <div ref={guessRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setGuessOpen((openMenu) => !openMenu)
                                setMenuOpen(false)
                                setGenOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                            aria-expanded={guessOpen}
                        >
                            <span>{guessLabel}</span>
                            <ChevronDownIcon className={`h-5 w-5 transition-transform ${guessOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {guessOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                {GUESS_OPTIONS.map((option) => (
                                    <button
                                        key={option.label}
                                        type='button'
                                        onClick={() => {
                                            setGuessLimit(option.id)
                                            setGuessOpen(false)
                                        }}
                                        className={`w-full cursor-pointer px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800 ${
                                            guessLimit === option.id ? 'bg-gray-100 dark:bg-zinc-800' : ''
                                        }`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                <button
                    type='button'
                    onClick={() => setKeep((current) => !current)}
                    className='mb-6 flex w-full cursor-pointer items-start gap-2 text-left'
                    aria-pressed={keep}
                >
                    <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                            keep
                                ? 'border-black bg-black dark:border-white dark:bg-white'
                                : 'border-gray-300 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                        }`}
                    >
                        {keep && <CheckIcon className='h-3 w-3 text-white dark:text-black' />}
                    </span>
                    <span>
                        <span className='block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                            Save settings until changed
                        </span>
                        <span className='mt-0.5 block text-xs text-gray-500 dark:text-zinc-400'>
                            The next idols use this setup until you change it.
                        </span>
                    </span>
                </button>
                <div className='flex justify-center'>
                    <button
                        type='button'
                        disabled={busy || selectedGens.length === 0}
                        onClick={() =>
                            onStart({
                                group: selected,
                                gens: selectedGens,
                                maxGuesses: guessLimit,
                                saved: keep,
                            })
                        }
                        className='w-[200px] cursor-pointer rounded-full bg-pink-600 hover:bg-pink-700 transition-colors font-bold px-4 py-1.5 text-white disabled:cursor-not-allowed disabled:opacity-50'
                    >
                        Start
                    </button>
                </div>
            </div>
            </div>
        </div>
    )
}

function ChevronDownIcon({ className }: { className?: string }) {
    return (
        <svg xmlns='http://www.w3.org/2000/svg' className={className} viewBox='0 0 20 20' fill='currentColor'>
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
        <svg xmlns='http://www.w3.org/2000/svg' className={className} viewBox='0 0 20 20' fill='currentColor'>
            <path
                fillRule='evenodd'
                d='M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z'
                clipRule='evenodd'
            />
        </svg>
    )
}

function CloseIcon() {
    return (
        <svg className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
        </svg>
    )
}
