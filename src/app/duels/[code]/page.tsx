'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import DuelButton from '@/components/duels/DuelButton'
import DuelLobby from '@/components/duels/DuelLobby'
import DuelPageHeader from '@/components/duels/DuelPageHeader'
import { joinDuelLobby } from '@/lib/duels/api'
import { duelErrorMessage } from '@/lib/duels/errors'
import { useDuelLobby } from '@/hooks/useDuelLobby'

export default function DuelLobbyPage() {
    const params = useParams()
    const code = String(params.code ?? '').toUpperCase()
    const [joined, setJoined] = useState(false)
    const [joinError, setJoinError] = useState('')
    const lobby = useDuelLobby(joined ? code : '')

    useEffect(() => {
        if (!code) return
        let cancelled = false
        void joinDuelLobby(code)
            .then(() => {
                if (!cancelled) setJoined(true)
            })
            .catch((error) => {
                if (!cancelled) setJoinError(duelErrorMessage(error))
            })
        return () => {
            cancelled = true
        }
    }, [code])

    if (joinError || lobby.error) {
        return (
            <DuelLobbyFrame>
                <div className='flex flex-1 flex-col items-center justify-center px-4 text-center'>
                    <p>{joinError || lobby.error}</p>
                    <DuelButton href='/duels' className='mt-4'>
                        Back to Duels
                    </DuelButton>
                </div>
            </DuelLobbyFrame>
        )
    }

    if (!lobby.lobby) {
        return (
            <DuelLobbyFrame>
                <div className='flex flex-1 items-center justify-center text-sm text-gray-500 dark:text-zinc-400'>
                    Joining lobby…
                </div>
            </DuelLobbyFrame>
        )
    }

    return (
        <DuelLobbyFrame>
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
        </DuelLobbyFrame>
    )
}

function DuelLobbyFrame({ children }: { children: React.ReactNode }) {
    return (
        <main className='min-h-dvh overflow-x-clip'>
            <div className='mx-auto flex min-h-dvh w-full max-w-6xl flex-col'>
                <DuelPageHeader />
                {children}
            </div>
        </main>
    )
}
