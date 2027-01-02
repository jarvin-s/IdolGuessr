import { useState, useRef, useEffect } from 'react'
import {
    DIFFICULTIES,
    DIFFICULTY_DESCRIPTIONS,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    getDifficultyConfig,
    loadSavedDifficulty,
    loadSavedImageMode,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'
import VisualGroupField from '@/components/filters/VisualGroupField'
import {
    DEFAULT_INFINITE_GEN_FILTER,
    INFINITE_GEN_OPTIONS,
    INFINITE_GEN_VALUES,
} from '@/utils/genFilter'
import PinkButton from '@/components/ui/PinkButton'
import { getUnfinishedVisualRuns } from '@/lib/player'
import {
    firstAvailableVisualDifficulty,
    visualSlotInProgress,
} from '@/lib/savedGameResume'

type GroupFilter = 'boy-group' | 'girl-group' | 'both'

interface InfiniteStartModalProps {
    isOpen: boolean
    onStart: (
        groupFilter: GroupFilter,
        genFilter: number[],
        difficulty: InfiniteDifficulty,
        imageMode: ImageMode
    ) => void | Promise<void>
    onBack?: () => void
}

const IMAGE_MODES: ImageMode[] = ['pixelated', 'zoom']

const GROUP_OPTIONS: { value: GroupFilter; label: string }[] = [
    { value: 'both', label: 'Both' },
    { value: 'boy-group', label: 'Boy groups' },
    { value: 'girl-group', label: 'Girl groups' },
]

export default function InfiniteStartModal({
    isOpen,
    onStart,
    onBack,
}: InfiniteStartModalProps) {
    const [selectedGroupFilter, setSelectedGroupFilter] =
        useState<GroupFilter>('both')
    const [selectedGens, setSelectedGens] = useState<number[]>(
        DEFAULT_INFINITE_GEN_FILTER
    )
    const [selectedDifficulty, setSelectedDifficulty] =
        useState<InfiniteDifficulty>(() => loadSavedDifficulty())
    const [selectedImageMode, setSelectedImageMode] = useState<ImageMode>(() =>
        loadSavedImageMode()
    )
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

    useEffect(() => {
        if (!isOpen) return
        setStarting(false)
        startingRef.current = false
    }, [isOpen])

    if (!isOpen) return null

    const handleStart = async () => {
        if (
            startingRef.current ||
            selectedGens.length === 0 ||
            selectedSlotLocked
        )
            return

        startingRef.current = true
        setStarting(true)
        try {
            await onStart(
                selectedGroupFilter,
                selectedGens,
                selectedDifficulty,
                selectedImageMode
            )
        } finally {
            startingRef.current = false
            setStarting(false)
        }
    }

    const toggleGen = (gen: number) => {
        setSelectedGens((prev) => {
            if (prev.includes(gen)) {
                // Don't allow deselecting if it's the last  one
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
        <div className='fixed top-14 right-0 bottom-0 left-0 z-[300] overflow-y-auto p-4'>
            <div className='flex min-h-full items-center justify-center'>
            <div className='modal-fade-in relative w-full max-w-sm rounded-md bg-white p-10 dark:bg-zinc-900'>
                {onBack && (
                    <button
                        type='button'
                        onClick={onBack}
                        disabled={starting}
                        className='mb-4 flex h-8 w-fit cursor-pointer items-center justify-center gap-2 rounded-full bg-gray-100 px-3 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        aria-label='Go back'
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
                                d='M10 19l-7-7m0 0l7-7m-7 7h18'
                            />
                        </svg>
                        <span className='text-sm text-gray-600 dark:text-zinc-400'>
                            Go back
                        </span>
                    </button>
                )}
                <div className='mb-4 flex items-center justify-center gap-2'>
                    <InfiniteIcon />
                    <h2 className='text-xl font-bold uppercase md:text-2xl'>
                        Infinite Mode
                    </h2>
                </div>

                {!onBack && (
                    <div className='mb-6 bg-purple-100 p-3 text-sm'>
                        <p className='mb-2 text-lg text-gray-700 dark:text-zinc-800'>
                            <strong>How to play:</strong>
                        </p>
                        <ul className='space-y-1 text-sm text-gray-700 dark:text-zinc-800'>
                            <li className='flex items-start gap-2'>
                                <span>•</span>
                                <span>
                                    Guess the {selectedImageMode === 'zoom' ? 'zoomed-in' : 'pixelated'} idol&apos;s name in{' '}
                                    {getDifficultyConfig(selectedDifficulty).maxGuesses}{' '}
                                    tries.
                                </span>
                            </li>
                            <li className='flex items-start gap-2'>
                                <span>•</span>
                                <span>
                                    After guessing correctly, instantly move on to the
                                    next idol.
                                </span>
                            </li>
                            <li className='flex items-start gap-2'>
                                <span>•</span>
                                <span>Enjoy the endless idols!</span>
                            </li>
                        </ul>
                    </div>
                )}

                <div className='mb-4'>
                    <h2 className='text-center text-xl font-bold uppercase md:text-2xl'>
                        Filters
                    </h2>
                </div>

                <div className='mb-4'>
                    <label className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                        Difficulty
                    </label>
                    <div ref={difficultyDropdownRef} className='relative'>
                        <button
                            type='button'
                            onClick={() => {
                                setDifficultyDropdownOpen(!difficultyDropdownOpen)
                                setGroupDropdownOpen(false)
                                setGenDropdownOpen(false)
                            }}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:hover:border-zinc-500'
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
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:hover:border-zinc-500'
                        >
                            <span>{IMAGE_MODE_LABELS[selectedImageMode]}</span>
                            <ChevronDownIcon
                                className={`h-5 w-5 transition-transform ${imageModeDropdownOpen ? 'rotate-180' : ''}`}
                            />
                        </button>
                        {imageModeDropdownOpen && (
                            <div className='absolute z-10 mt-1 w-full border-2 border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg'>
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
                        id='infinite-group-lock-note'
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
                                specificGroups ? 'infinite-group-lock-note' : undefined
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
                                specificGroups ? 'infinite-group-lock-note' : undefined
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
                            void handleStart()
                        }}
                        disabled={
                            starting ||
                            selectedGens.length === 0 ||
                            selectedSlotLocked
                        }
                        aria-busy={starting}
                        className='w-[200px]'
                    >
                        {starting ? 'STARTING...' : 'START!'}
                    </PinkButton>
                </div>
            </div>
            </div>
        </div>
    )
}

function InfiniteIcon() {
    return (
        <svg
            xmlns='http://www.w3.org/2000/svg'
            width='36'
            height='36'
            viewBox='0 0 512 512'
        >
            <path
                fill='currentColor'
                d='M382 136c-40.87 0-73.46 20.53-93.6 37.76l-.71.61l-11.47 12.47l25.32 41.61l18.74-18.79C339.89 193.1 361.78 184 382 184c40.8 0 74 32.3 74 72s-33.2 72-74 72c-62 0-104.14-81.95-104.56-82.78C275 240.29 221.56 136 130 136C62.73 136 8 189.83 8 256s54.73 120 122 120c32.95 0 65.38-13.11 93.79-37.92l.61-.54l11.38-12.38l-25.33-41.61l-18.83 18.88C172 319.4 151.26 328 130 328c-40.8 0-74-32.3-74-72s33.2-72 74-72c62 0 104.14 81.95 104.56 82.78C237 271.71 290.44 376 382 376c67.27 0 122-53.83 122-120s-54.73-120-122-120'
            />
        </svg>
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
