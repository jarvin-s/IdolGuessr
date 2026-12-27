'use client'

import Image from 'next/image'
import { motion, useReducedMotion } from 'motion/react'
import TruncatedName from '@/components/duels/TruncatedName'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'
import type { DuelPlayer } from '@/lib/duels/types'

export default function PlayerBadge({
    player,
    online,
    wrong,
    correct,
    align = 'left',
    compact = false,
}: {
    player: DuelPlayer
    online: boolean
    wrong: boolean
    correct: boolean
    align?: 'left' | 'right'
    compact?: boolean
}) {
    const reduce = useReducedMotion()
    const dim = !online || player.left
    const mark = correct ? (
        <motion.span
            initial={reduce ? { opacity: 0 } : { scale: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            transition={
                reduce
                    ? { duration: 0.15 }
                    : { type: 'spring', stiffness: 260, damping: 16 }
            }
            className='text-emerald-500'
            aria-label='Correct'
        >
            ✓
        </motion.span>
    ) : wrong ? (
        <motion.span
            initial={reduce ? { opacity: 0 } : { scale: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            transition={
                reduce
                    ? { duration: 0.15 }
                    : { type: 'spring', stiffness: 260, damping: 16 }
            }
            className='font-bold text-red-500'
            aria-label='Incorrect'
        >
            ✕
        </motion.span>
    ) : null

    const identity = player.avatar_url ? (
        <span
            className={`relative inline-flex shrink-0 ${compact ? 'h-7 w-7' : 'h-7 w-7 sm:h-9 sm:w-9'}`}
        >
            <Image
                src={player.avatar_url}
                alt={player.nickname}
                width={compact ? 28 : 36}
                height={compact ? 28 : 36}
                className='h-full w-full rounded-full object-cover'
            />
            {mark ? (
                <span
                    className={`absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full bg-zinc-950 leading-none ${
                        compact
                            ? 'h-5 w-5 text-sm'
                            : 'h-5 w-5 text-sm'
                    }`}
                >
                    {mark}
                </span>
            ) : null}
        </span>
    ) : (
        <TruncatedName
            name={player.nickname}
            className={`min-w-0 truncate font-medium ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}
        />
    )

    return (
        <motion.div
            layout
            className={`flex min-w-0 items-center gap-1.5 ${
                compact ? 'max-w-[9.5rem]' : 'sm:gap-2'
            } ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}
            animate={{ opacity: dim ? 0.4 : 1 }}
            transition={reduce ? { duration: 0.15 } : undefined}
        >
            <PlayerProfileLink
                userId={player.user_id}
                enabled={Boolean(player.has_public_profile)}
                nickname={player.nickname}
                avatarUrl={player.avatar_url}
                className={`flex min-w-0 items-center gap-1.5 ${
                    align === 'right' ? 'flex-row-reverse text-right' : ''
                }`}
            >
                {identity}
                {player.avatar_url ? (
                    <span className='sr-only'>{player.nickname}</span>
                ) : null}
            </PlayerProfileLink>
            {player.avatar_url ? null : mark}
        </motion.div>
    )
}
