'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import GameHeader from '@/components/game/GameHeader'
import { useAuth } from '@/components/auth/AuthProvider'
import DuelJoinModal from '@/components/duels/DuelJoinModal'
import ModeExplain, { PARTY_EXPLAIN } from '@/components/duels/ModeExplain'
import DuelReconnectNotice from '@/components/duels/DuelReconnectNotice'
import { createDuelLobby, joinDuelLobby } from '@/lib/duels/api'
import { loadDuelConfig } from '@/lib/duels/config'
import { duelErrorMessage } from '@/lib/duels/errors'
import { inProgressMatchId, isMatchPlayer, openDuelMatch, recoverableMatchId } from '@/lib/duels/resume'

export default function PartyPage() {
    const router = useRouter()
    const { ready, isGuest, profile } = useAuth()
    const myId = profile?.id ?? ''
    const [joinOpen, setJoinOpen] = useState(false)
    const [hosting, setHosting] = useState(false)
    const [joining, setJoining] = useState(false)
    const [hostError, setHostError] = useState('')
    const [joinError, setJoinError] = useState('')
    const [resume, setResume] = useState<{ matchId: string; code: string } | null>(null)
    const busy = hosting || joining

    useEffect(() => {
        if (!resume) return
        openDuelMatch(router, resume.matchId, resume.code)
    }, [resume, router])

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
        setResume(null)
        try {
            const lobby = await joinDuelLobby(code, nickname)
            const matchId = inProgressMatchId(lobby)
            if (matchId && (await isMatchPlayer(matchId, myId))) {
                setResume({ matchId, code: lobby.code })
                setJoining(false)
                return
            }
            router.push(`/party/${lobby.code || code}`)
        } catch (error) {
            const matchId = await recoverableMatchId(code, error)
            if (matchId && (await isMatchPlayer(matchId, myId))) {
                setResume({ matchId, code })
                setJoining(false)
                return
            }
            if (matchId) {
                router.push(`/party/${code}`)
                return
            }
            setJoinError(duelErrorMessage(error))
            setJoining(false)
        }
    }

    return (
        <main className='mx-auto flex min-h-dvh w-full max-w-lg flex-col'>
            <div className='mx-auto w-full sm:max-w-md'>
                <GameHeader
                    timer=''
                    gameMode='duels'
                    onGameModeChange={() => {}}
                    showModeToggle={false}
                    onLogoClick={() => router.push('/')}
                />
            </div>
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
                {resume && !joinOpen ? (
                    <div className='mt-6'>
                        <DuelReconnectNotice
                            onReconnect={() =>
                                openDuelMatch(router, resume.matchId, resume.code)
                            }
                        />
                    </div>
                ) : null}
                <div className='mt-8 w-full max-w-md'>
                    <ModeExplain items={PARTY_EXPLAIN} />
                </div>
            </div>
            <DuelJoinModal
                open={joinOpen}
                onClose={() => {
                    if (joining) return
                    setJoinOpen(false)
                    setJoinError('')
                }}
                onJoin={(code, nickname) => void join(code, nickname)}
                askNickname={ready && isGuest}
                onCodeChange={() => {
                    setJoinError('')
                    setResume(null)
                }}
                joining={joining}
                error={joinError}
                onReconnect={
                    resume
                        ? () => openDuelMatch(router, resume.matchId, resume.code)
                        : undefined
                }
            />
        </main>
    )
}
