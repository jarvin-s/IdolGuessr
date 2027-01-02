'use client'

import { MUSIC_GAMES, type MusicGame, type PlayMode } from '@/lib/music'
import PinkButton from '@/components/ui/PinkButton'
import MusicRules from './MusicRules'

interface MusicStartModalProps {
    game: MusicGame
    open: boolean
    mode: PlayMode
    loading: boolean
    error?: string
    groupLabel?: string
    onChooseGroups?: () => void
    onPastSongs?: () => void
    past?: boolean
    completedCount?: number | null
    onStart: () => void
}

export default function MusicStartModal({
    game,
    open,
    mode,
    loading,
    error = '',
    groupLabel,
    onChooseGroups,
    onPastSongs,
    past = false,
    completedCount = null,
    onStart,
}: MusicStartModalProps) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-[500] flex items-center justify-center bg-black/40 px-4'>
            <div className='w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'>
                <h2 className='text-2xl font-bold'>
                    {MUSIC_GAMES[game].title}
                </h2>
                {mode === 'daily' &&
                    !past &&
                    completedCount !== null &&
                    completedCount !== undefined && (
                        <p className='mt-2 text-sm text-gray-500 italic dark:text-zinc-400'>
                            <span className='font-semibold text-pink-600 not-italic'>
                                {completedCount.toLocaleString()}
                            </span>{' '}
                            {completedCount === 1 ? 'person has' : 'people have'}{' '}
                            completed today&apos;s {MUSIC_GAMES[game].title}
                        </p>
                    )}
                <MusicRules game={game} mode={mode} past={past} />
                {mode === 'infinite' && onChooseGroups && (
                    <div className='mt-5 text-left'>
                        <span className='mb-1 block text-sm font-medium text-gray-700 dark:text-zinc-300'>
                            Groups
                        </span>
                        <button
                            type='button'
                            onClick={onChooseGroups}
                            className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                        >
                            <span className='truncate'>{groupLabel}</span>
                            <span className='text-sm text-gray-500 dark:text-zinc-400'>
                                Change
                            </span>
                        </button>
                    </div>
                )}
                {error && <p className='mt-4 text-sm text-red-600'>{error}</p>}
                <div className='flex flex-col items-center justify-center'>
                    <PinkButton
                        onClick={onStart}
                        disabled={loading || Boolean(error)}
                        className='mt-6 w-[200px]'
                    >
                        {loading ? 'Loading…' : 'START!'}
                    </PinkButton>
                    {mode === 'daily' && onPastSongs ? (
                        <PinkButton
                            onClick={onPastSongs}
                            className='mt-3 w-[200px] border-2 border-pink-700 bg-transparent! text-pink-700! hover:bg-pink-700/10! hover:text-pink-700!'
                        >
                            Past songs
                        </PinkButton>
                    ) : null}
                </div>
            </div>
        </div>
    )
}
