'use client'

import DuelButton from '@/components/duels/DuelButton'

export default function DuelReconnectNotice({
    onReconnect,
    busy = false,
    compact = false,
}: {
    onReconnect: () => void
    busy?: boolean
    compact?: boolean
}) {
    return (
        <div className='flex w-full max-w-lg flex-col items-center gap-3 px-4 text-center'>
            <p
                className={
                    compact
                        ? 'text-sm font-semibold text-black dark:text-zinc-100'
                        : 'max-w-full text-base leading-snug font-bold tracking-[0.08em] text-black uppercase italic sm:text-xl sm:tracking-[0.14em] dark:text-zinc-100'
                }
            >
                A match is in progress
            </p>
            <DuelButton onClick={onReconnect} disabled={busy}>
                {busy ? 'Reconnecting…' : 'Reconnect'}
            </DuelButton>
        </div>
    )
}
