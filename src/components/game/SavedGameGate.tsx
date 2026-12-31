'use client'

import type { SavedGameBootStatus } from '@/hooks/useSavedGameBoot'

export default function SavedGameGate({
    status,
    onRetry,
}: {
    status: SavedGameBootStatus
    onRetry: () => void
}) {
    if (status === 'error') {
        return (
            <div className='fixed inset-0 flex flex-col items-center justify-center gap-4 bg-white px-6 text-center dark:bg-zinc-950'>
                <p className='text-sm text-gray-600 dark:text-zinc-400'>
                    Could not load your saved game.
                </p>
                <button
                    type='button'
                    onClick={onRetry}
                    className='cursor-pointer rounded-full bg-pink-600 px-5 py-2 text-sm font-semibold text-white hover:bg-pink-700'
                >
                    Try again
                </button>
            </div>
        )
    }

    return (
        <div className='fixed inset-0 flex items-center justify-center bg-white dark:bg-zinc-950'>
            <p className='text-sm text-gray-500 dark:text-zinc-400'>Loading...</p>
        </div>
    )
}
