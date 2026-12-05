'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import DuelChoiceModal from '@/components/duels/DuelChoiceModal'
import DuelPageHeader from '@/components/duels/DuelPageHeader'
import DuelSetupModal from '@/components/duels/DuelSetupModal'
import ModeExplain, { DUELS_EXPLAIN } from '@/components/duels/ModeExplain'
import QueueScreen from '@/components/duels/QueueScreen'
import { MATCHMAKING_ENABLED } from '@/lib/duels/constants'
import { useDuelQueue } from '@/hooks/useDuelQueue'

export default function DuelsPage() {
    const queue = useDuelQueue()
    const { isGuest } = useAuth()
    const [step, setStep] = useState<'choice' | 'quick' | null>(null)

    return (
        <main className='mx-auto flex min-h-dvh w-full max-w-lg flex-col'>
            <DuelPageHeader />
            <div className='mb-6 flex items-center justify-between gap-2 px-4'>
                <Link href='/' className={navButton}>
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
                    Back to menu
                </Link>
                <Link
                    href='/leaderboard?tab=duels'
                    className={navButton}
                    aria-label='Leaderboard'
                >
                    <LeaderboardIcon />
                    <span className='hidden sm:inline'>Leaderboard</span>
                </Link>
            </div>
            {MATCHMAKING_ENABLED && queue.searching && queue.config ? (
                <div className='px-4'>
                    <QueueScreen
                        config={queue.config}
                        elapsedSeconds={queue.elapsedSeconds}
                        onCancel={queue.leave}
                    />
                </div>
            ) : (
                <div className='mx-4 flex flex-col gap-6'>
                    <div className='rounded-md border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700'>
                        <p className='text-sm text-zinc-500'>Find an opponent.</p>
                        <button
                            type='button'
                            onClick={() => setStep('choice')}
                            className='mt-4 cursor-pointer rounded-full bg-pink-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-pink-700'
                        >
                            Play
                        </button>
                    </div>
                    <ModeExplain items={DUELS_EXPLAIN} />
                </div>
            )}
            {MATCHMAKING_ENABLED && queue.error ? (
                <p className='mt-3 px-4 text-sm text-red-600'>{queue.error}</p>
            ) : null}
            <DuelChoiceModal
                open={step === 'choice' && !queue.searching}
                onClose={() => setStep(null)}
                onQuickMatch={
                    MATCHMAKING_ENABLED ? () => setStep('quick') : undefined
                }
                onRanked={
                    MATCHMAKING_ENABLED
                        ? () => {
                              if (isGuest) return
                              setStep(null)
                              void queue.join({ ranked: true })
                          }
                        : undefined
                }
                rankedDisabled={isGuest}
            />
            <DuelSetupModal
                open={
                    MATCHMAKING_ENABLED && step === 'quick' && !queue.searching
                }
                onClose={() => setStep('choice')}
                onQuickMatch={(config) => {
                    setStep(null)
                    void queue.join(config)
                }}
            />
        </main>
    )
}

const navButton =
    'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-200 px-2.5 py-1.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 sm:px-3 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900'

function LeaderboardIcon() {
    return (
        <svg
            className='h-4 w-4'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
        >
            <path d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' />
        </svg>
    )
}
