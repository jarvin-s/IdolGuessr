'use client'

import type { ReactNode } from 'react'

export default function DuelChoiceModal({
    open,
    onClose,
    onCreate,
    onJoin,
    onQuickMatch,
    creating = false,
    error = '',
}: {
    open: boolean
    onClose: () => void
    onCreate: () => void
    onJoin: () => void
    onQuickMatch?: () => void
    creating?: boolean
    error?: string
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
                    Challenge friends in a lobby
                </p>
                <div className='mt-6 flex flex-col gap-3'>
                    <ChoiceButton onClick={onCreate} disabled={creating} tone='primary' icon={<CreateIcon />}>
                        {creating ? 'Creating…' : 'Create lobby'}
                    </ChoiceButton>
                    <ChoiceButton onClick={onJoin} tone='secondary' icon={<JoinIcon />}>
                        Join lobby
                    </ChoiceButton>
                    {onQuickMatch ? (
                        <ChoiceButton onClick={onQuickMatch} tone='tertiary' icon={<QuickMatchIcon />}>
                            Quick match
                        </ChoiceButton>
                    ) : null}
                </div>
                {error ? <p className='mt-3 text-sm text-red-600'>{error}</p> : null}
            </div>
        </div>
    )
}

const choiceButton =
    'relative flex h-11 w-full cursor-pointer items-center justify-center rounded-full px-12 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

const tones = {
    primary: 'border-2 border-transparent bg-pink-600 text-white hover:bg-pink-700',
    secondary: 'border-2 border-pink-500 text-pink-600 hover:bg-pink-500/10 dark:text-pink-400',
    tertiary:
        'border-2 border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800',
}

function ChoiceButton({
    children,
    icon,
    onClick,
    disabled = false,
    tone,
}: {
    children: ReactNode
    icon: ReactNode
    onClick: () => void
    disabled?: boolean
    tone: keyof typeof tones
}) {
    return (
        <button type='button' onClick={onClick} disabled={disabled} className={`${choiceButton} ${tones[tone]}`}>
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

function CreateIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden='true'>
            <path d='M12 5v14' />
            <path d='M5 12h14' />
        </svg>
    )
}

function JoinIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
            <path d='M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4' />
            <path d='M10 17l5-5-5-5' />
            <path d='M15 12H3' />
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
