import { useState, useEffect, useRef } from 'react'
import { getProfile, getUnfinishedVisualRuns, savePlayerSettings } from '@/lib/player'
import {
    firstAvailableVisualDifficulty,
    visualSlotInProgress,
} from '@/lib/savedGameResume'
import {
    DIFFICULTIES,
    DIFFICULTY_DESCRIPTIONS,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    loadSavedDifficulty,
    loadSavedImageMode,
    saveImageMode,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'
import VisualGroupField from '@/components/filters/VisualGroupField'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    INFINITE_GEN_OPTIONS,
    INFINITE_GEN_VALUES,
    isValidInfiniteGenFilter,
} from '@/utils/genFilter'
import PinkButton from '@/components/ui/PinkButton'

interface FilterModalProps {
    isOpen: boolean
    onClose: () => void
    notice?: string
    onConfirm: (
        groupFilter: 'boy-group' | 'girl-group' | 'both',
        genFilter: number[],
        difficulty: InfiniteDifficulty,
        imageMode: ImageMode
    ) => void | Promise<void>
    onPlayAgain?: (
        groupFilter: 'boy-group' | 'girl-group' | 'both',
        genFilter: number[],
        difficulty: InfiniteDifficulty,
        imageMode: ImageMode
    ) => void | Promise<void>
}

const IMAGE_MODES: ImageMode[] = ['pixelated', 'zoom']

const GROUP_OPTIONS: {
    value: 'boy-group' | 'girl-group' | 'both'
    label: string
}[] = [
    { value: 'both', label: 'Both' },
    { value: 'boy-group', label: 'Boy Groups' },
    { value: 'girl-group', label: 'Girl Groups' },
]

export default function FilterModal({
    isOpen,
    onClose,
    notice,
    onConfirm,
    onPlayAgain,
}: FilterModalProps) {
    const [selectedGroupFilter, setSelectedGroupFilter] = useState<
        'boy-group' | 'girl-group' | 'both'
    >('both')
    const [selectedGens, setSelectedGens] = useState<number[]>(
        DEFAULT_INFINITE_GEN_FILTER
    )
    const [selectedDifficulty, setSelectedDifficulty] =
        useState<InfiniteDifficulty>('normal')
    const [selectedImageMode, setSelectedImageMode] =
        useState<ImageMode>('pixelated')
    const [groupDropdownOpen, setGroupDropdownOpen] = useState(false)
    const [genDropdownOpen, setGenDropdownOpen] = useState(false)
    const [difficultyDropdownOpen, setDifficultyDropdownOpen] = useState(false)
    const [imageModeDropdownOpen, setImageModeDropdownOpen] = useState(false)
    const [specificGroups, setSpecificGroups] = useState(false)
    const [starting, setStarting] = useState(false)
    const startingRef = useRef(false)

    const groupDropdownRef = useRef<HTMLDivElement>(null)
    const genDropdownRef = useRef<HTMLDivElement>(null)
    const difficultyDropdownRef = useRef<HTMLDivElement>(null)
    const imageModeDropdownRef = useRef<HTMLDivElement>(null)

    // Load saved filters when modal opens
    useEffect(() => {
        if (isOpen) {
            try {
                const savedGroupFilter = getProfile()?.group_filter
                if (
                    savedGroupFilter === 'boy-group' ||
                    savedGroupFilter === 'girl-group' ||
                    savedGroupFilter === 'both'
                ) {
                    setSelectedGroupFilter(savedGroupFilter)
                } else {
                    setSelectedGroupFilter('both')
                }

                const savedGenFilter = getProfile()?.gen_filter
                if (isValidInfiniteGenFilter(savedGenFilter)) {
                    setSelectedGens(savedGenFilter)
                } else {
                    setSelectedGens(DEFAULT_INFINITE_GEN_FILTER)
                }

                setSelectedDifficulty(loadSavedDifficulty())
                setSelectedImageMode(loadSavedImageMode())
            } catch {
                setSelectedGroupFilter('both')
                setSelectedGens(DEFAULT_INFINITE_GEN_FILTER)
                setSelectedDifficulty('normal')
                setSelectedImageMode('pixelated')
            }

            // Reset dropdown states
            setGroupDropdownOpen(false)
            setGenDropdownOpen(false)
            setDifficultyDropdownOpen(false)
            setImageModeDropdownOpen(false)
            setStarting(false)
            startingRef.current = false
        }
    }, [isOpen])

    const unfinishedRuns = getUnfinishedVisualRuns()
    const selectedSlotLocked = visualSlotInProgress(
        unfinishedRuns,
        selectedDifficulty,
        selectedImageMode,
    )

    useEffect(() => {
        if (!isOpen) return
        setSelectedDifficulty((current) => {
            const next = firstAvailableVisualDifficulty(
                getUnfinishedVisualRuns(),
                selectedImageMode,
                current,
            )
            return next ?? current
        })
    }, [isOpen, selectedImageMode])

    // Close dropdowns when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                groupDropdownRef.current &&
                !groupDropdownRef.current.contains(event.target as Node)
            ) {
                setGroupDropdownOpen(false)
            }
            if (
                genDropdownRef.current &&
                !genDropdownRef.current.contains(event.target as Node)
            ) {
                setGenDropdownOpen(false)
            }
            if (
                difficultyDropdownRef.current &&
                !difficultyDropdownRef.current.contains(event.target as Node)
            ) {
                setDifficultyDropdownOpen(false)
            }
            if (
                imageModeDropdownRef.current &&
                !imageModeDropdownRef.current.contains(event.target as Node)
            ) {
                setImageModeDropdownOpen(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        return () =>
            document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    useEffect(() => {
        if (!specificGroups) return
        setGroupDropdownOpen(false)
        setGenDropdownOpen(false)
    }, [specificGroups])

    if (!isOpen) return null

    const handleConfirm = async () => {
        if (
            startingRef.current ||
            selectedGens.length === 0 ||
            selectedSlotLocked
        )
            return

        startingRef.current = true
        setStarting(true)
        try {
            try {
                void savePlayerSettings({
                    group_filter: selectedGroupFilter,
                    gen_filter: selectedGens,
                    difficulty: selectedDifficulty,
                })
                saveImageMode(selectedImageMode)
            } catch {
                // Ignore settings errors
            }

            await onConfirm(
                selectedGroupFilter,
                selectedGens,
                selectedDifficulty,
                selectedImageMode
            )
            if (onPlayAgain) {
                await onPlayAgain(
                    selectedGroupFilter,
                    selectedGens,
                    selectedDifficulty,
                    selectedImageMode
                )
            }
        } finally {
            startingRef.current = false
            setStarting(false)
        }
    }

    const toggleGen = (gen: number) => {
        setSelectedGens((prev) => {
            if (prev.includes(gen)) {
                // Don't allow deselecting if it's the last one
                if (prev.length === 1) return prev
                return prev.filter((g) => g !== gen)
            }
            return [...prev, gen].sort()
        })
    }

    const getGenDisplayText = () => {
        if (selectedGens.length === INFINITE_GEN_VALUES.length) return 'All Gens'
        return selectedGens.map((g) => `Gen ${g}`).join(', ')
    }

    const getGroupDisplayText = () => {
        const option = GROUP_OPTIONS.find(
            (opt) => opt.value === selectedGroupFilter
        )
        return option?.label || 'Both'
    }

    return (
        <div className='fixed inset-0 z-[300] overflow-y-auto bg-black/40 p-4'>
            <div className='flex min-h-full items-center justify-center'>
            <div className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-10 dark:bg-zinc-900'>
                {/* Close button in top right of modal */}
                <button
                    onClick={onClose}
                    disabled={starting}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 dark:bg-zinc-800 transition-colors hover:bg-gray-200 dark:hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50'
                    aria-label='Close Change Group Type'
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

                <div className='mb-6 flex items-center justify-center'>
                    <h2 className='text-xl font-bold uppercase md:text-2xl'>
                        Filters
                    </h2>
                </div>
                {notice && (
                    <p
                        role='status'
                        className='-mt-2 mb-6 text-center text-sm font-medium text-gray-700 dark:text-zinc-200'
                    >
                        {notice}
                    </p>
                )}

                <div className='mb-4'>
                    <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Difficulty
                    </label>
                    <div ref={difficultyDropdownRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setDifficultyDropdownOpen(
                                    !difficultyDropdownOpen
                                )
                                setGroupDropdownOpen(false)
                                setGenDropdownOpen(false)
                                setImageModeDropdownOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-left font-medium transition-all'
                        >
                            <span>{DIFFICULTY_LABELS[selectedDifficulty]}</span>
                            <ChevronDownIcon
                                className={`h-5 w-5 transition-transform ${difficultyDropdownOpen ? 'rotate-180' : ''}`}
                            />
                        </button>
                        {difficultyDropdownOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg'>
                                {DIFFICULTIES.map((option) => {
                                    const locked = visualSlotInProgress(
                                        unfinishedRuns,
                                        option,
                                        selectedImageMode,
                                    )
                                    return (
                                    <button
                                        key={option}
                                        type='button'
                                        disabled={locked}
                                        onClick={() => {
                                            if (locked) return
                                            setSelectedDifficulty(option)
                                            setDifficultyDropdownOpen(false)
                                        }}
                                        className={`w-full px-3 py-2 text-left transition-all ${
                                            locked
                                                ? 'cursor-not-allowed opacity-50'
                                                : 'cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800'
                                        } ${
                                            selectedDifficulty === option
                                                ? 'bg-gray-100 dark:bg-zinc-800'
                                                : ''
                                        }`}
                                    >
                                        <span className='block font-medium'>
                                            {DIFFICULTY_LABELS[option]}
                                            {locked ? ' · In progress' : ''}
                                        </span>
                                        <span className='block text-xs text-gray-500 dark:text-zinc-400'>
                                            {DIFFICULTY_DESCRIPTIONS[option]}
                                        </span>
                                    </button>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                    <p className='mt-1 text-xs text-gray-500 dark:text-zinc-400'>
                        {DIFFICULTY_DESCRIPTIONS[selectedDifficulty]}
                    </p>
                </div>

                <div className='mb-4'>
                    <label className='mb-1 flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Image Style
                    </label>
                    <div ref={imageModeDropdownRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setImageModeDropdownOpen(!imageModeDropdownOpen)
                                setDifficultyDropdownOpen(false)
                                setGroupDropdownOpen(false)
                                setGenDropdownOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        >
                            <span>{IMAGE_MODE_LABELS[selectedImageMode]}</span>
                            <ChevronDownIcon
                                className={`h-5 w-5 transition-transform ${imageModeDropdownOpen ? 'rotate-180' : ''}`}
                            />
                        </button>
                        {imageModeDropdownOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                {IMAGE_MODES.map((option) => (
                                    <button
                                        key={option}
                                        type='button'
                                        onClick={() => {
                                            setSelectedImageMode(option)
                                            setImageModeDropdownOpen(false)
                                        }}
                                        className={`w-full cursor-pointer px-3 py-2 text-left transition-all hover:bg-gray-50 dark:hover:bg-zinc-800 ${
                                            selectedImageMode === option
                                                ? 'bg-gray-100 dark:bg-zinc-800'
                                                : ''
                                        }`}
                                    >
                                        <span className='block font-medium'>
                                            {IMAGE_MODE_LABELS[option]}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <VisualGroupField
                    category={selectedGroupFilter}
                    onChange={(groups) => setSpecificGroups(groups.length > 0)}
                />
                {specificGroups && (
                    <p
                        id='filter-group-lock-note'
                        className='-mt-2 mb-4 text-xs text-pink-600'
                    >
                        Select All groups to enable group type and generation.
                    </p>
                )}

                {/* Group Type Dropdown */}
                <div className='mb-4'>
                    <label
                        className={`mb-1 block text-sm font-medium ${specificGroups ? 'text-gray-400 dark:text-zinc-500' : 'text-gray-700 dark:text-zinc-300'}`}
                    >
                        Group Type
                    </label>
                    <div ref={groupDropdownRef} className='relative'>
                        <button
                            type='button'
                            disabled={specificGroups}
                            aria-describedby={
                                specificGroups ? 'filter-group-lock-note' : undefined
                            }
                            onClick={() => {
                                setGroupDropdownOpen(!groupDropdownOpen)
                                setGenDropdownOpen(false)
                                setDifficultyDropdownOpen(false)
                                setImageModeDropdownOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        >
                            <span>{getGroupDisplayText()}</span>
                            <ChevronDownIcon
                                className={`h-5 w-5 transition-transform ${groupDropdownOpen ? 'rotate-180' : ''}`}
                            />
                        </button>
                        {groupDropdownOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg'>
                                {GROUP_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type='button'
                                        onClick={() => {
                                            setSelectedGroupFilter(option.value)
                                            setGroupDropdownOpen(false)
                                        }}
                                        className={`w-full cursor-pointer px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800 ${
                                            selectedGroupFilter === option.value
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

                {/* Gen Multi-Select Dropdown */}
                <div className='mb-6'>
                    <label
                        className={`mb-1 block text-sm font-medium ${specificGroups ? 'text-gray-400 dark:text-zinc-500' : 'text-gray-700 dark:text-zinc-300'}`}
                    >
                        Generation
                    </label>
                    <div ref={genDropdownRef} className='relative'>
                        <button
                            type='button'
                            disabled={specificGroups}
                            aria-describedby={
                                specificGroups ? 'filter-group-lock-note' : undefined
                            }
                            onClick={() => {
                                setGenDropdownOpen(!genDropdownOpen)
                                setGroupDropdownOpen(false)
                                setDifficultyDropdownOpen(false)
                                setImageModeDropdownOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        >
                            <span>{getGenDisplayText()}</span>
                            <ChevronDownIcon
                                className={`h-5 w-5 transition-transform ${genDropdownOpen ? 'rotate-180' : ''}`}
                            />
                        </button>
                        {genDropdownOpen && (
                            <div className='mt-1 max-h-40 w-full overflow-y-auto border-2 border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'>
                                {INFINITE_GEN_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type='button'
                                        onClick={() => toggleGen(option.value)}
                                        className='flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left font-medium transition-all hover:bg-gray-50 dark:hover:bg-zinc-800'
                                    >
                                        <div
                                            className={`flex h-5 w-5 items-center justify-center border-2 ${
                                                selectedGens.includes(
                                                    option.value
                                                )
                                                    ? 'border-black bg-black'
                                                    : 'border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-900'
                                            }`}
                                        >
                                            {selectedGens.includes(
                                                option.value
                                            ) && (
                                                <CheckIcon className='h-3 w-3 text-white' />
                                            )}
                                        </div>
                                        <span>{option.label}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className='flex justify-center'>
                    <PinkButton
                        onClick={() => {
                            void handleConfirm()
                        }}
                        disabled={
                            starting ||
                            selectedGens.length === 0 ||
                            selectedSlotLocked
                        }
                        aria-busy={starting}
                        className='w-full md:w-[150px]'
                    >
                        {starting ? 'STARTING...' : 'START!'}
                    </PinkButton>
                </div>
            </div>
            </div>
        </div>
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
