'use client'

import type { MusicGame, PlayMode } from '@/lib/music'

export default function MusicRules({
    game,
    mode,
    past = false,
}: {
    game: MusicGame
    mode: PlayMode
    past?: boolean
}) {
    if (game === 'song') {
        return (
            <ul className='mt-4 space-y-2 text-left text-sm text-gray-600 dark:text-zinc-300'>
                <li>
                    {mode === 'daily' && !past
                        ? "Listen to a tiny clip of today's K-pop song and name it."
                        : 'Listen to a tiny clip of a K-pop song and name it.'}
                </li>
                <li>
                    You get 5 clips: 0.1s, 0.5s, 2s, 8s, and 15s.
                </li>
                <li>
                    Each wrong guess or skip unlocks the next longer clip.
                </li>
                <li>
                    Pick a song from the search list — fewer clips means a better score!
                </li>
            </ul>
        )
    }

    return (
        <ul className='mt-4 space-y-2 text-left text-sm text-gray-600 dark:text-zinc-300'>
            <li>
                {mode === 'daily' && !past
                    ? "Today's song has been scrambled."
                    : 'A song has been scrambled.'}
            </li>
            <li>Tap a piece to hear it, then drag it into the puzzle.</li>
            <li>A green square shows where the piece will land.</li>
            <li>The two corner pieces are already in place.</li>
            <li>
                Stuck? Tap Check to see which pieces are right (+10 seconds
                penalty).
            </li>
        </ul>
    )
}
