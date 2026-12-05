'use client'

import Image from 'next/image'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { guessCaption, type GuessToast } from '@/components/duels/GuessFeed'
import type { DuelPlayer } from '@/lib/duels/types'

export default function PlayerBadge({
    player,
    online,
    done,
    correct,
    toast,
    align = 'left',
    compact = false,
}: {
    player: DuelPlayer
    online: boolean
    done: boolean
    correct: boolean
    toast?: GuessToast
    align?: 'left' | 'right'
    compact?: boolean
}) {
    const reduce = useReducedMotion()
    const initials = player.nickname.slice(0, 2).toUpperCase()
    const dim = !online || player.left
    const mark = correct ? (
        <motion.span
            initial={reduce ? { opacity: 0 } : { scale: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 260, damping: 16 }}
            className='text-emerald-500'
            aria-label='Correct'
        >
            ✓
        </motion.span>
    ) : done ? (
        <span className='text-xs text-zinc-400'>···</span>
    ) : null

    if (compact) {
        return (
            <motion.span
                layout
                className={`inline-flex max-w-[8.5rem] items-center gap-1 text-[11px] font-medium ${
                    align === 'right' ? 'flex-row-reverse' : ''
                }`}
                animate={{ opacity: dim ? 0.4 : 1 }}
                transition={reduce ? { duration: 0.15 } : undefined}
            >
                <span className='truncate'>
                    {toast ? guessCaption(player.nickname, toast.text) : player.nickname}
                </span>
                {mark}
            </motion.span>
        )
    }

    return (
        <motion.div
            layout
            className={`flex min-w-0 items-center gap-1.5 sm:gap-2 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}
            animate={{ opacity: dim ? 0.4 : 1 }}
            transition={reduce ? { duration: 0.15 } : undefined}
        >
            {player.avatar_url ? (
                <Image
                    src={player.avatar_url}
                    alt=''
                    width={36}
                    height={36}
                    className='h-7 w-7 shrink-0 rounded-full object-cover sm:h-9 sm:w-9'
                />
            ) : (
                <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-bold sm:h-9 sm:w-9 sm:text-xs dark:bg-zinc-700'>
                    {initials}
                </span>
            )}
            <span className='min-w-0'>
                <span className='block truncate text-xs font-medium sm:text-sm'>{player.nickname}</span>
                <span className='block h-3.5 overflow-hidden sm:h-4'>
                    <AnimatePresence mode='wait'>
                        {toast ? (
                            <motion.span
                                key={toast.id}
                                initial={reduce ? { opacity: 0 } : { opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: reduce ? 0.15 : 0.2 }}
                                className='block truncate text-[10px] font-medium text-zinc-600 sm:text-xs dark:text-zinc-200'
                            >
                                {guessCaption(player.nickname, toast.text)}
                            </motion.span>
                        ) : null}
                    </AnimatePresence>
                </span>
            </span>
            {mark}
        </motion.div>
    )
}
