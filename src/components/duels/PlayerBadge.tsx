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
}: {
    player: DuelPlayer
    online: boolean
    done: boolean
    correct: boolean
    toast?: GuessToast
    align?: 'left' | 'right'
}) {
    const reduce = useReducedMotion()
    const initials = player.nickname.slice(0, 2).toUpperCase()
    const dim = !online || player.left

    return (
        <motion.div
            layout
            className={`flex min-w-0 items-center gap-2 ${align === 'right' ? 'flex-row-reverse' : ''}`}
            animate={{ opacity: dim ? 0.4 : 1 }}
            transition={reduce ? { duration: 0.15 } : undefined}
        >
            {player.avatar_url ? (
                <Image
                    src={player.avatar_url}
                    alt=''
                    width={36}
                    height={36}
                    className='h-9 w-9 rounded-full object-cover'
                />
            ) : (
                <span className='flex h-9 w-9 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold dark:bg-zinc-700'>
                    {initials}
                </span>
            )}
            <span className='min-w-0 shrink truncate text-sm font-medium'>{player.nickname}</span>
            <AnimatePresence mode='wait'>
                {toast ? (
                    <motion.span
                        key={toast.id}
                        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: reduce ? 0.15 : 0.2 }}
                        className='min-w-0 shrink truncate text-xs font-medium text-zinc-600 dark:text-zinc-200'
                    >
                        {guessCaption(player.nickname, toast.text)}
                    </motion.span>
                ) : null}
            </AnimatePresence>
            {correct ? (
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
            ) : null}
        </motion.div>
    )
}
