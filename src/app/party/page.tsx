'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import GameHeader from '@/components/game/GameHeader'
import AccountModal from '@/components/modals/AccountModal'
import { useAuth } from '@/components/auth/AuthProvider'
import DuelJoinModal from '@/components/duels/DuelJoinModal'
import ModeExplain, { PARTY_EXPLAIN } from '@/components/duels/ModeExplain'
import { createDuelLobby, joinDuelLobby } from '@/lib/duels/api'
import { loadDuelConfig } from '@/lib/duels/config'
import { duelErrorMessage } from '@/lib/duels/errors'

export default function PartyPage() {
    const router = useRouter()
    const { ready, isGuest } = useAuth()
    const [joinOpen, setJoinOpen] = useState(false)
    const [showAccount, setShowAccount] = useState(false)
    const [hosting, setHosting] = useState(false)
    const [joining, setJoining] = useState(false)
    const [hostError, setHostError] = useState('')
    const [joinError, setJoinError] = useState('')
    const busy = hosting || joining

    const host = async () => {
        if (busy) return
        setHosting(true)
        setHostError('')
        try {
            const lobby = await createDuelLobby(loadDuelConfig())
            router.push(`/party/${lobby.code}`)
        } catch (error) {
            setHostError(duelErrorMessage(error))
            setHosting(false)
        }
    }

    const join = async (code: string, nickname: string) => {
        if (joining) return
        setJoining(true)
        setJoinError('')
        try {
            await joinDuelLobby(code, nickname)
            router.push(`/party/${code}`)
        } catch (error) {
            setJoinError(duelErrorMessage(error))
            setJoining(false)
        }
    }

    return (
        <main className='mx-auto flex min-h-dvh w-full max-w-lg flex-col'>
            <GameHeader
                timer=''
                onShowAccount={() => setShowAccount(true)}
                gameMode='duels'
                onGameModeChange={() => {}}
                showModeToggle={false}
                onLogoClick={() => router.push('/')}
            />
            <div className='flex flex-1 flex-col items-center justify-center px-4 pb-16 text-center'>
                <h1 className='text-2xl font-bold'>Party</h1>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    Play together with friends
                </p>
                <div className='mt-6 flex flex-col items-center gap-3'>
                    <button
                        type='button'
                        onClick={() => void host()}
                        disabled={busy}
                        className='flex w-[200px] cursor-pointer items-center justify-center rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50'
                    >
                        {hosting ? 'Hosting…' : 'Host'}
                    </button>
                    <button
                        type='button'
                        onClick={() => setJoinOpen(true)}
                        disabled={busy}
                        className='flex w-[200px] cursor-pointer items-center justify-center rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50'
                    >
                        Join
                    </button>
                </div>
                {hostError ? (
                    <p className='mt-3 text-sm text-red-600'>{hostError}</p>
                ) : null}
                <div className='mt-8 w-full max-w-md'>
                    <ModeExplain items={PARTY_EXPLAIN} />
                </div>
            </div>
            <AccountModal
                isOpen={showAccount}
                onClose={() => setShowAccount(false)}
            />
            <DuelJoinModal
                open={joinOpen}
                onClose={() => {
                    if (joining) return
                    setJoinOpen(false)
                    setJoinError('')
                }}
                onJoin={(code, nickname) => void join(code, nickname)}
                askNickname={ready && isGuest}
                onCodeChange={() => setJoinError('')}
                joining={joining}
                error={joinError}
            />
        </main>
    )
}
