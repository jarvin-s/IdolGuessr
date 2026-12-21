'use client'

import { useMemo, useState } from 'react'
import DuelLobby from '@/components/duels/DuelLobby'
import DuelPageHeader from '@/components/duels/DuelPageHeader'
import { DEFAULT_DUEL_CONFIG } from '@/lib/duels/config'
import type { DuelLobby as Lobby, DuelPlayer } from '@/lib/duels/types'

const PREVIEW_HOST_ID = 'preview-host'

const PREVIEW_NAMES = [
    'IdolGuessr',
    'MINA',
    'SuperLongNickname',
    'JENNIE',
    'WINTER',
    'BangChan',
    'KARINA',
    'HanniPham',
    'YEJI',
    'FelixLee',
    'Danielle',
    'RYUJIN',
    'Hyunjin',
    'SAKURA',
    'WonYoung',
]

function previewMembers(): DuelPlayer[] {
    return PREVIEW_NAMES.map((nickname, index) => ({
        user_id: index === 0 ? PREVIEW_HOST_ID : `preview-${index}`,
        team: index < 8 ? 1 : 2,
        nickname,
        avatar_url: null,
        is_creator: index === 0 || index === 9,
        left: false,
        online: index !== 6 && index !== 13,
    }))
}

export default function PartyLobbyPreview() {
    const [members, setMembers] = useState(previewMembers)
    const lobby = useMemo<Lobby>(
        () => ({
            id: 'preview-lobby',
            code: 'PREVIEW',
            host_id: PREVIEW_HOST_ID,
            config: { ...DEFAULT_DUEL_CONFIG, max_players: 20 },
            status: 'open',
            match_id: null,
            members,
        }),
        [members]
    )

    return (
        <main className='min-h-dvh overflow-x-clip'>
            <div className='mx-auto flex min-h-dvh w-full max-w-6xl flex-col'>
                <div className='mx-auto w-full sm:max-w-md'>
                    <DuelPageHeader />
                </div>
                <DuelLobby
                    lobby={lobby}
                    myId={PREVIEW_HOST_ID}
                    isHost
                    memberOnline={(userId) => {
                        const member = members.find(
                            (entry) => entry.user_id === userId
                        )
                        return member?.online ?? null
                    }}
                    canStart
                    onChangeConfig={() => undefined}
                    onMove={(userId, team) => {
                        setMembers((current) =>
                            current.map((member) =>
                                member.user_id === userId
                                    ? { ...member, team }
                                    : member
                            )
                        )
                    }}
                    onKick={(userId) => {
                        setMembers((current) =>
                            current.filter(
                                (member) => member.user_id !== userId
                            )
                        )
                    }}
                    onStart={() => undefined}
                    onLeave={() => undefined}
                />
            </div>
        </main>
    )
}
