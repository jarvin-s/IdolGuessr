'use client'

import HealthBar from '@/components/duels/HealthBar'
import MultiplierBadge from '@/components/duels/MultiplierBadge'
import PlayerBadge from '@/components/duels/PlayerBadge'
import RoundTimer from '@/components/duels/RoundTimer'
import { maleoTrials } from '@/components/leaderboard/fonts'
import type { DuelPlayer } from '@/lib/duels/types'

export default function DuelHud({
    players,
    myTeam,
    teamHp,
    secondsLeft,
    multiplier,
    roundNo,
    playerOnline,
    reconnecting = false,
    correctIds,
    wrongIds,
    pressured,
    untimed = false,
    shakeTeam,
    hit = null,
    party = false,
}: {
    players: DuelPlayer[]
    myTeam: 1 | 2
    teamHp: [number, number]
    secondsLeft: number
    multiplier: number
    roundNo: number
    playerOnline: (userId: string) => boolean | null
    reconnecting?: boolean
    correctIds: string[]
    wrongIds: string[]
    pressured: boolean
    untimed?: boolean
    shakeTeam: 1 | 2 | null
    hit?: { key: number; damage: number; team: 1 | 2 } | null
    party?: boolean
}) {
    const mine = players.filter((player) => player.team === myTeam)
    const theirs = players.filter((player) => player.team !== myTeam)
    const myHp = myTeam === 1 ? teamHp[0] : teamHp[1]
    const theirHp = myTeam === 1 ? teamHp[1] : teamHp[0]

    const badges = (list: DuelPlayer[], align: 'left' | 'right') => {
        const compact = list.length > 2
        return (
            <div
                className={
                    compact
                        ? `flex flex-wrap gap-x-2 gap-y-1 ${align === 'right' ? 'justify-end' : ''}`
                        : align === 'right'
                          ? 'flex flex-col items-end gap-2'
                          : 'space-y-2'
                }
            >
                {list.map((player) => (
                    <PlayerBadge
                        key={player.user_id}
                        player={player}
                        online={playerOnline(player.user_id) !== false}
                        wrong={wrongIds.includes(player.user_id)}
                        correct={correctIds.includes(player.user_id)}
                        align={align}
                        compact={compact}
                    />
                ))}
            </div>
        )
    }

    return (
        <div className='grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-3'>
            <div className='space-y-2'>
                <HealthBar
                    hp={myHp}
                    side='left'
                    shake={shakeTeam === myTeam}
                    hitKey={hit?.team === myTeam ? hit.key : 0}
                    damage={hit?.team === myTeam ? hit.damage : 0}
                />
                <div>{badges(mine, 'left')}</div>
            </div>
            <div className='flex flex-col items-center gap-1 px-1 sm:px-2'>
                <p
                    className={
                        party
                            ? `${maleoTrials.className} text-2xl leading-none tracking-wide text-black uppercase sm:text-3xl dark:text-white`
                            : 'text-[10px] font-bold tracking-wide text-zinc-500 uppercase'
                    }
                >
                    Round {roundNo}
                </p>
                <RoundTimer
                    secondsLeft={secondsLeft}
                    pressured={pressured}
                    untimed={untimed}
                />
                <MultiplierBadge multiplier={multiplier} />
                {reconnecting ? (
                    <p className='text-[10px] font-semibold text-amber-600'>
                        Reconnecting...
                    </p>
                ) : null}
            </div>
            <div className='space-y-2'>
                <HealthBar
                    hp={theirHp}
                    side='right'
                    shake={shakeTeam !== null && shakeTeam !== myTeam}
                    hitKey={hit && hit.team !== myTeam ? hit.key : 0}
                    damage={hit && hit.team !== myTeam ? hit.damage : 0}
                />
                {badges(theirs, 'right')}
            </div>
        </div>
    )
}
