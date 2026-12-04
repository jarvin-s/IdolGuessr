'use client'

import type { ReactNode } from 'react'

export default function DuelChoiceModal({
    open,
    onClose,
    onQuickMatch,
    onRanked,
    rankedDisabled = false,
}: {
    open: boolean
    onClose: () => void
    onQuickMatch?: () => void
    onRanked?: () => void
    rankedDisabled?: boolean
}) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-600 flex items-center justify-center overflow-y-auto bg-black/40 px-3 py-4 sm:px-4'>
            <div
                className='modal-fade-in relative my-auto w-full max-w-sm rounded-2xl bg-white p-4 text-center shadow-xl sm:p-6 dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='duel-choice-title'
            >
                <button
                    type='button'
                    onClick={onClose}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    aria-label='Close'
                >
                    <CloseIcon />
                </button>
                <h2 id='duel-choice-title' className='text-2xl font-bold'>
                    Duels
                </h2>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    Find an opponent
                </p>
                <div className='mt-6 flex flex-col gap-3'>
                    {onQuickMatch ? (
                        <ChoiceButton onClick={onQuickMatch} tone='primary' icon={<QuickMatchIcon />}>
                            Quick match
                        </ChoiceButton>
                    ) : null}
                    {onRanked ? (
                        <div>
                            <ChoiceButton
                                onClick={onRanked}
                                disabled={rankedDisabled}
                                tone='secondary'
                                icon={<RankedIcon />}
                                describedBy={rankedDisabled ? 'ranked-login-note' : undefined}
                            >
                                Ranked match
                            </ChoiceButton>
                            {rankedDisabled ? (
                                <p id='ranked-login-note' className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                                    You need to be logged in to play ranked.
                                </p>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    )
}

const choiceButton =
    'relative flex h-11 w-full cursor-pointer items-center justify-center rounded-full px-12 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

const tones = {
    primary: 'border-2 border-transparent bg-pink-600 text-white hover:bg-pink-700',
    secondary: 'border-2 border-pink-500 text-pink-600 hover:bg-pink-500/10 dark:text-pink-400',
}

function ChoiceButton({
    children,
    icon,
    onClick,
    disabled = false,
    tone,
    describedBy,
}: {
    children: ReactNode
    icon: ReactNode
    onClick: () => void
    disabled?: boolean
    tone: keyof typeof tones
    describedBy?: string
}) {
    return (
        <button
            type='button'
            onClick={onClick}
            disabled={disabled}
            aria-describedby={describedBy}
            className={`${choiceButton} ${tones[tone]}`}
        >
            <span className='absolute left-4 flex h-5 w-5 items-center justify-center'>{icon}</span>
            {children}
        </button>
    )
}

function CloseIcon() {
    return (
        <svg className='h-4 w-4 text-gray-600 dark:text-zinc-400' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
        </svg>
    )
}

function RankedIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <path d='M12 2.5l2.7 6.4 6.9.6-5.2 4.5 1.6 6.7L12 17.8 5.9 20.7l1.6-6.7L2.4 9.5l6.9-.6L12 2.5z' />
        </svg>
    )
}

function QuickMatchIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
            <path d='M13 2L3 14h9l-1 8 10-12h-9l1-8z' />
        </svg>
    )
}
