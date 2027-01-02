'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import FeedbackIcon from '@/components/theme/FeedbackIcon'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import { feedbackPalette } from '@/lib/feedbackPalette'
import idolNames from '@/data/idolNames.json'
import PinkButton from '@/components/ui/PinkButton'

const LISTBOX_ID = 'idol-guess-suggestions'

interface IdolTextInputProps {
    onSubmit: (guess: string) => void
    disabled?: boolean
    busy?: boolean
    className?: string
    isAnimating?: boolean
    notInList?: boolean
    notice?: string | null
    gameWon?: boolean
    gameLost?: boolean
    correctAnswer?: string
    revealOnWin?: boolean
    resetKey?: string | number
}

export default function IdolTextInput({
    onSubmit,
    disabled = false,
    busy = false,
    className = '',
    isAnimating = false,
    notInList = false,
    notice = null,
    gameWon = false,
    gameLost = false,
    correctAnswer = '',
    revealOnWin = false,
    resetKey,
}: IdolTextInputProps) {
    const [value, setValue] = useState('')
    const [open, setOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(-1)
    const [showIncorrect, setShowIncorrect] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const listRef = useRef<HTMLUListElement>(null)
    const pointerMoved = useRef(false)
    const wasAnimatingRef = useRef(false)
    const incorrectTimerRef = useRef<number | null>(null)
    const restoreFocusRef = useRef(false)
    const lastSubmittedRef = useRef('')

    const suggestions = useMemo(() => {
        const query = value.trim().toUpperCase()
        if (!query) return []
        const ranked = new Map<string, number>()
        for (const name of idolNames as string[]) {
            const upper = name.toUpperCase()
            const index = upper.indexOf(query)
            if (index < 0 || ranked.has(name)) continue
            const rank =
                index === 0
                    ? 0
                    : upper.includes(` ${query}`)
                      ? 1
                      : 2
            ranked.set(name, rank)
        }
        return [...ranked.keys()].sort(
            (a, b) =>
                ranked.get(a)! - ranked.get(b)! || a.localeCompare(b)
        )
    }, [value])

    useEffect(() => {
        setActiveIndex(-1)
    }, [value])

    useEffect(() => {
        const list = listRef.current
        if (pointerMoved.current) {
            pointerMoved.current = false
            return
        }
        if (!list || activeIndex < 0) return
        const item = list.children[activeIndex] as HTMLElement | undefined
        if (!item) return
        const top = item.offsetTop
        const bottom = top + item.offsetHeight
        if (top < list.scrollTop) list.scrollTop = top
        else if (bottom > list.scrollTop + list.clientHeight) {
            list.scrollTop = bottom - list.clientHeight
        }
    }, [activeIndex])

    const selectSuggestion = (name: string) => {
        setValue(name)
        setOpen(false)
        setActiveIndex(-1)
        inputRef.current?.focus()
    }

    const submit = (guess: string) => {
        const trimmed = guess.trim()
        if (!trimmed || disabled || busy) return
        lastSubmittedRef.current = trimmed
        onSubmit(trimmed)
        setOpen(false)
        setActiveIndex(-1)
    }

    const showingCorrect = revealOnWin && gameWon
    const answer = correctAnswer.replace(/\u200b/g, '').trim()
    const showingLoss = gameLost
    const lossMessage = `Nice try! It was ${answer}`

    // Clear a leftover guess when a mode that does not hold the answer is won.
    useEffect(() => {
        if (gameWon && !revealOnWin) setValue('')
    }, [gameWon, revealOnWin])

    useLayoutEffect(() => {
        if (showingCorrect) return
        setValue('')
        lastSubmittedRef.current = ''
    }, [correctAnswer, showingCorrect])

    useEffect(() => {
        if (!restoreFocusRef.current) return
        if (!disabled && !gameWon && !gameLost) {
            inputRef.current?.focus()
        }
    }, [disabled, gameWon, gameLost, correctAnswer])

    useEffect(() => {
        if (resetKey === undefined) return
        setValue('')
        setOpen(false)
        setActiveIndex(-1)
        lastSubmittedRef.current = ''
        if (disabled || gameWon || gameLost) return
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
        const input = inputRef.current
        input?.focus()
        input?.select()
    }, [resetKey, disabled, gameWon, gameLost])

    useEffect(() => {
        const started = isAnimating && !wasAnimatingRef.current
        wasAnimatingRef.current = isAnimating
        if (!started || notInList || gameWon || gameLost) return

        // A wrong idol is cleared so the next guess starts empty.
        setValue('')
        setShowIncorrect(true)
        setOpen(false)
        if (incorrectTimerRef.current !== null) {
            window.clearTimeout(incorrectTimerRef.current)
        }
        incorrectTimerRef.current = window.setTimeout(() => {
            setShowIncorrect(false)
            incorrectTimerRef.current = null
        }, 1000)
    }, [isAnimating, notInList, gameWon, gameLost])

    useEffect(() => {
        return () => {
            if (incorrectTimerRef.current !== null) {
                window.clearTimeout(incorrectTimerRef.current)
            }
        }
    }, [])

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (suggestions.length === 0) return
            setOpen(true)
            setActiveIndex((i) => (i + 1) % suggestions.length)
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (suggestions.length === 0) return
            setOpen(true)
            setActiveIndex((i) =>
                i <= 0 ? suggestions.length - 1 : i - 1
            )
        } else if (e.key === 'Enter') {
            e.preventDefault()
            if (notInList || showIncorrect) return
            if (open && activeIndex >= 0 && suggestions[activeIndex]) {
                submit(suggestions[activeIndex])
            } else {
                submit(value)
            }
        } else if (e.key === 'Escape') {
            setOpen(false)
        }
    }

    const feedback = showingLoss
        ? ''
        : notInList
          ? 'NOT IN IDOL LIST'
          : notice
            ? notice
            : showIncorrect
              ? 'INCORRECT'
              : ''
    const winName = (
        lastSubmittedRef.current ||
        value ||
        correctAnswer
    ).trim()
    const shownText = showingLoss
        ? lossMessage
        : showingCorrect
          ? winName
          : feedback || value

    const { colorblind } = useColorblind()
    const palette = feedbackPalette(colorblind)
    const result = showingCorrect ? 'correct' : showingLoss || feedback ? 'wrong' : null
    const borderClass = result
        ? 'border-transparent'
        : 'border-gray-300 dark:border-zinc-600'
    const bgClass = result === 'correct'
        ? palette.bannerCorrect
        : result === 'wrong'
          ? palette.bannerWrong
          : 'bg-gray-200 dark:bg-zinc-800'

    return (
        <div className={`relative w-full shrink-0 ${className}`}>
            <div
                className={`relative flex flex-nowrap items-center rounded-md border-2 transition-colors duration-300 ${bgClass} ${borderClass} ${
                    isAnimating && !gameWon ? 'shake-animation' : ''
                }`}
            >
                {result && (
                    <div
                        className={`pointer-events-none flex min-w-0 flex-1 items-center justify-center gap-2 px-4 py-3 text-lg font-bold tracking-wider text-white ${
                            showingLoss ? 'normal-case' : 'uppercase'
                        }`}
                    >
                        <FeedbackIcon mark={result} className='h-5 w-5 shrink-0 text-white' />
                        <span className='truncate'>{shownText}</span>
                    </div>
                )}
                <input
                    ref={inputRef}
                    type='text'
                    inputMode='text'
                    autoComplete='off'
                    autoCorrect='off'
                    autoCapitalize='characters'
                    spellCheck={false}
                    value={shownText}
                    readOnly={!!feedback || showingCorrect || showingLoss}
                    disabled={disabled}
                    placeholder="WHAT'S YOUR GUESS?"
                    onChange={(e) => {
                        if (feedback || showingCorrect || showingLoss) return
                        setValue(e.target.value)
                        setOpen(true)
                    }}
                    onFocus={() => {
                        restoreFocusRef.current = true
                        if (!feedback && !showingCorrect && !showingLoss) setOpen(true)
                    }}
                    onBlur={() => setOpen(false)}
                    onKeyDown={handleKeyDown}
                    role='combobox'
                    aria-controls={LISTBOX_ID}
                    aria-expanded={open && suggestions.length > 0}
                    aria-autocomplete='list'
                    className={`${
                        result
                            ? 'sr-only'
                            : 'min-w-0 flex-1 bg-transparent px-4 py-3 text-lg font-bold tracking-wider whitespace-nowrap outline-none'
                    } ${
                        showingLoss ? 'normal-case' : 'uppercase'
                    } ${
                        feedback || showingCorrect || showingLoss
                            ? 'caret-transparent'
                            : ''
                    } ${
                        showingCorrect || showingLoss
                            ? 'text-white disabled:opacity-100'
                            : feedback
                              ? 'text-white placeholder:text-white/70 disabled:opacity-50'
                              : 'text-black placeholder:text-black/30 disabled:opacity-50 dark:text-zinc-100 dark:placeholder:text-zinc-100/30'
                    }`}
                />
                {!showingCorrect && !showingLoss && !feedback && (
                    <PinkButton
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => submit(value)}
                        disabled={disabled || busy || !!feedback || !value.trim()}
                        tabIndex={-1}
                        size='visual'
                        className='mr-2'
                    >
                        GUESS
                    </PinkButton>
                )}
            </div>

            {open && !feedback && !showingCorrect && !showingLoss && suggestions.length > 0 && (
                <ul
                    ref={listRef}
                    id={LISTBOX_ID}
                    role='listbox'
                    className='absolute bottom-full left-0 z-250 mb-2 max-h-60 w-full touch-pan-y overflow-y-auto overscroll-contain rounded-md border border-gray-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900'
                >
                    {suggestions.map((name, index) => (
                        <li
                            key={`${name}-${index}`}
                            role='option'
                            aria-selected={index === activeIndex}
                            onMouseDown={(e) => {
                                e.preventDefault()
                                selectSuggestion(name)
                            }}
                            onMouseEnter={() => {
                                pointerMoved.current = true
                                setActiveIndex(index)
                            }}
                            className={`cursor-pointer px-4 py-2.5 text-base font-semibold uppercase text-black dark:text-zinc-100 ${
                                index === activeIndex
                                    ? 'bg-gray-200 dark:bg-zinc-700'
                                    : ''
                            }`}
                        >
                            {name}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
