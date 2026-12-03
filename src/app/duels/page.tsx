'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import DuelChoiceModal from '@/components/duels/DuelChoiceModal'
import DuelJoinModal from '@/components/duels/DuelJoinModal'
import DuelPageHeader from '@/components/duels/DuelPageHeader'
import DuelSetupModal from '@/components/duels/DuelSetupModal'
import QueueScreen from '@/components/duels/QueueScreen'
import { MATCHMAKING_ENABLED } from '@/lib/duels/constants'
import { createDuelLobby, joinDuelLobby } from '@/lib/duels/api'
import { loadDuelConfig, normalizeDuelConfig } from '@/lib/duels/config'
import { duelErrorMessage } from '@/lib/duels/errors'
import { useDuelQueue } from '@/hooks/useDuelQueue'

export function DuelsHub({
    initialStep = 'choice',
}: {
    initialStep?: 'choice' | 'join' | null
}) {
    const router = useRouter()
    const params = useSearchParams()
    const queue = useDuelQueue()
    const [step, setStep] = useState<'choice' | 'join' | 'quick' | null>(
        initialStep
    )
    const [busy, setBusy] = useState(false)
    const [joining, setJoining] = useState(false)
    const [joinError, setJoinError] = useState('')
    const [error, setError] = useState('')
    const code = params.get('code')

    useEffect(() => {
        if (!code) return
        router.replace(`/duels/${code.trim().toUpperCase()}`)
    }, [code, router])

    const join = async (next: string) => {
        if (joining) return
        setJoining(true)
        setJoinError('')
        try {
            await joinDuelLobby(next)
            router.push(`/duels/${next}`)
        } catch (err) {
            setJoinError(duelErrorMessage(err))
            setJoining(false)
        }
    }

    const create = async () => {
        if (busy) return
        setBusy(true)
        setError('')
        try {
            const lobby = await createDuelLobby(
                normalizeDuelConfig({ ...loadDuelConfig(), game_mode: 'visual' })
            )
            router.push(`/duels/${lobby.code}`)
        } catch (err) {
            setError(duelErrorMessage(err))
            setBusy(false)
        }
    }

    if (code) return <main className='min-h-dvh' />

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
                <div className='mx-4 rounded-md border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700'>
                    <p className='text-sm text-zinc-500'>
                        Invite friends and play together.
                    </p>
                    <button
                        type='button'
                        onClick={() => setStep('choice')}
                        className='mt-4 cursor-pointer rounded-full bg-pink-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-pink-700'
                    >
                        Play
                    </button>
                </div>
            )}
            {MATCHMAKING_ENABLED && queue.error ? (
                <p className='mt-3 px-4 text-sm text-red-600'>{queue.error}</p>
            ) : null}
            <DuelChoiceModal
                open={step === 'choice' && !queue.searching}
                onClose={() => setStep(null)}
                onCreate={() => void create()}
                onJoin={() => setStep('join')}
                onQuickMatch={
                    MATCHMAKING_ENABLED ? () => setStep('quick') : undefined
                }
                creating={busy}
                error={error}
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
            <DuelJoinModal
                open={step === 'join' && !queue.searching}
                onClose={() => setStep('choice')}
                onJoin={(next) => void join(next)}
                onCodeChange={() => setJoinError('')}
                joining={joining}
                error={joinError}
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

export default function DuelsPage() {
    return (
        <Suspense>
            <DuelsHub />
        </Suspense>
    )
}
