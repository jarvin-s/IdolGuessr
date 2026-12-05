'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import DuelButton from '@/components/duels/DuelButton'
import DuelLobby from '@/components/duels/DuelLobby'
import DuelPageHeader from '@/components/duels/DuelPageHeader'
import { useAuth } from '@/components/auth/AuthProvider'
import { useNicknameCheck } from '@/hooks/useNicknameCheck'
import { joinDuelLobby } from '@/lib/duels/api'
import { duelErrorCode, duelErrorMessage } from '@/lib/duels/errors'
import { nicknameFormatMessage } from '@/lib/nickname/format'
import { useDuelLobby } from '@/hooks/useDuelLobby'

export default function PartyLobbyPage() {
    const params = useParams()
    const code = String(params.code ?? '').toUpperCase()
    const { ready } = useAuth()
    const [nickname, setNickname] = useState('')
    const [needsNickname, setNeedsNickname] = useState(false)
    const [joined, setJoined] = useState(false)
    const [joining, setJoining] = useState(false)
    const [joinError, setJoinError] = useState('')
    const nicknameCheck = useNicknameCheck(nickname)
    const lobby = useDuelLobby(joined ? code : '')

    useEffect(() => {
        if (!ready || !code) return
        let cancelled = false
        void joinDuelLobby(code)
            .then(() => {
                if (!cancelled) setJoined(true)
            })
            .catch((error) => {
                if (cancelled) return
                if (duelErrorCode(error) === 'nickname_required') {
                    setNeedsNickname(true)
                    return
                }
                setJoinError(duelErrorMessage(error))
            })
        return () => {
            cancelled = true
        }
    }, [ready, code])

    const joinAsGuest = async () => {
        if (joining) return
        const name = nickname.trim()
        const format = nicknameFormatMessage(name)
        if (format) {
            setJoinError(format)
            return
        }
        const { nicknameBlocked } = await import('@/lib/nickname/matcher')
        if (nicknameBlocked(name)) {
            setJoinError("That nickname isn't allowed.")
            return
        }
        setJoining(true)
        setJoinError('')
        try {
            await joinDuelLobby(code, name)
            setJoined(true)
        } catch (error) {
            setJoinError(duelErrorMessage(error))
            setJoining(false)
        }
    }

    if (needsNickname && !joined) {
        return (
            <PartyLobbyFrame>
                <form
                    className='mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-4 pb-16 text-center'
                    onSubmit={(event) => {
                        event.preventDefault()
                        void joinAsGuest()
                    }}
                >
                    <h1 className='text-2xl font-bold'>Join party</h1>
                    <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                        Choose a nickname for this party
                    </p>
                    <label className='mt-6 block w-full text-left'>
                        <span className='text-sm text-gray-500 dark:text-zinc-400'>Nickname</span>
                        <input
                            value={nickname}
                            onChange={(event) => {
                                setNickname(event.target.value)
                                setJoinError('')
                            }}
                            onFocus={nicknameCheck.arm}
                            maxLength={20}
                            autoComplete='off'
                            autoFocus
                            aria-label='Nickname'
                            placeholder='Letters, numbers, or underscores'
                            className='mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-black outline-none focus:border-gray-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300'
                        />
                    </label>
                    <DuelButton
                        type='submit'
                        className='mt-4 w-full'
                        disabled={joining || nicknameCheck.blocked || nicknameCheck.checking}
                    >
                        {joining ? 'Joining…' : 'Join party'}
                    </DuelButton>
                    {nicknameCheck.blocked ? (
                        <p className='mt-3 text-sm text-red-600'>That nickname isn&apos;t allowed.</p>
                    ) : joinError ? (
                        <p className='mt-3 text-sm text-red-600'>{joinError}</p>
                    ) : null}
                </form>
            </PartyLobbyFrame>
        )
    }

    if (joinError || lobby.error) {
        return (
            <PartyLobbyFrame>
                <div className='flex flex-1 flex-col items-center justify-center px-4 text-center'>
                    <p>{joinError || lobby.error}</p>
                    <DuelButton href='/party' className='mt-4'>
                        Back to Party
                    </DuelButton>
                </div>
            </PartyLobbyFrame>
        )
    }

    if (!lobby.lobby) {
        return (
            <PartyLobbyFrame>
                <div className='flex flex-1 items-center justify-center text-sm text-gray-500 dark:text-zinc-400'>
                    Joining lobby…
                </div>
            </PartyLobbyFrame>
        )
    }

    return (
        <PartyLobbyFrame>
            <DuelLobby
                lobby={lobby.lobby}
                myId={lobby.myId}
                isHost={lobby.isHost}
                onlineIds={lobby.onlineIds}
                reconnecting={lobby.reconnecting}
                canStart={lobby.canStart}
                error={lobby.actionError}
                onChangeConfig={(config) => void lobby.changeConfig(config)}
                onMove={(userId, team) => lobby.move(userId, team)}
                onKick={(userId) => void lobby.kick(userId)}
                onStart={() => void lobby.start()}
                onLeave={() => void lobby.leave()}
                starting={lobby.starting}
            />
        </PartyLobbyFrame>
    )
}

function PartyLobbyFrame({ children }: { children: React.ReactNode }) {
    return (
        <main className='min-h-dvh overflow-x-clip'>
            <div className='mx-auto flex min-h-dvh w-full max-w-6xl flex-col'>
                <DuelPageHeader />
                {children}
            </div>
        </main>
    )
}
