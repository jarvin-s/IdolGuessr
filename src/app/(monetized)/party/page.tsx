'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import GameHeader from '@/components/game/GameHeader'
import { useAuth } from '@/components/auth/AuthProvider'
import DuelJoinModal from '@/components/duels/DuelJoinModal'
import MaskIcon from '@/components/icons/MaskIcon'
import DuelReconnectNotice from '@/components/duels/DuelReconnectNotice'
import { createDuelLobby, joinDuelLobby } from '@/lib/duels/api'
import { loadDuelConfig } from '@/lib/duels/config'
import { duelErrorMessage } from '@/lib/duels/errors'
import {
    inProgressMatchId,
    isMatchPlayer,
    openDuelMatch,
    recoverableMatchId,
} from '@/lib/duels/resume'
import { maleoTrials } from '@/components/leaderboard/fonts'

export default function PartyPage() {
    const router = useRouter()
    const { ready, isGuest, profile } = useAuth()
    const myId = profile?.id ?? ''
    const [joinOpen, setJoinOpen] = useState(false)
    const [hosting, setHosting] = useState(false)
    const [joining, setJoining] = useState(false)
    const [hostError, setHostError] = useState('')
    const [joinError, setJoinError] = useState('')
    const [resume, setResume] = useState<{
        matchId: string
        code: string
    } | null>(null)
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
                <h1
                    className={`${maleoTrials.className} text-[40px] leading-[0.9] tracking-[0.04em] uppercase sm:text-[52px]`}
                >
                    Party
                </h1>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    Play together with friends
                </p>
                <div className='mt-8 flex w-full max-w-md flex-col gap-4'>
                    <motion.button
                        type='button'
                        onClick={() => void host()}
                        disabled={busy}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
                        className='flex min-h-44 cursor-pointer flex-col items-start justify-between rounded-md border border-pink-200 bg-gradient-to-br from-pink-400 via-white to-pink-50 p-5 text-left shadow-sm transition-colors hover:border-pink-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-pink-500/30 dark:from-pink-700 dark:via-pink-900 dark:to-pink-950 dark:hover:border-pink-200'
                    >
                        <span className='flex h-10 w-10 items-center justify-center rounded-md bg-white/80 text-pink-600 dark:bg-zinc-950/60 dark:text-pink-300'>
                            <MaskIcon src='/icons/people.svg' size={22} />
                        </span>
                        <span>
                            <span className='block text-2xl font-bold'>
                                {hosting ? 'Hosting…' : 'Host'}
                            </span>
                            <span className='mt-1 block text-sm text-gray-600 dark:text-zinc-300'>
                                Start a private lobby
                            </span>
                        </span>
                    </motion.button>
                    <motion.button
                        type='button'
                        onClick={() => setJoinOpen(true)}
                        disabled={busy}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: 0.05 }}
                        className='flex min-h-44 cursor-pointer flex-col items-start justify-between rounded-md border border-pink-200 bg-gradient-to-br from-pink-400 via-white to-pink-50 p-5 text-left shadow-sm transition-colors hover:border-pink-300 disabled:cursor-not-allowed disabled:opacity-50 dark:border-pink-500/30 dark:from-pink-700 dark:via-pink-900 dark:to-pink-950 dark:hover:border-pink-200'
                    >
                        <span className='flex h-10 w-10 items-center justify-center rounded-md bg-white/80 text-pink-600 dark:bg-zinc-950/60 dark:text-pink-300'>
                            <MaskIcon src='/icons/invite.svg' size={22} />
                        </span>
                        <span>
                            <span className='block text-2xl font-bold'>
                                Join
                            </span>
                            <span className='mt-1 block text-sm text-gray-600 dark:text-zinc-300'>
                                Enter a party code
                            </span>
                        </span>
                    </motion.button>
                </div>
                {hostError ? (
                    <p className='mt-3 text-sm text-red-600'>{hostError}</p>
                ) : null}
                {resume && !joinOpen ? (
                    <div className='mt-6'>
                        <DuelReconnectNotice
                            onReconnect={() =>
                                openDuelMatch(
                                    router,
                                    resume.matchId,
                                    resume.code
                                )
                            }
                        />
                    </div>
                ) : null}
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
                        ? () =>
                              openDuelMatch(router, resume.matchId, resume.code)
                        : undefined
                }
            />
        </main>
    )
}
