'use client'

import type { MusicGame, PlayMode } from '@/lib/music'
import MusicRules from './MusicRules'

interface MusicRulesModalProps {
    game: MusicGame
    open: boolean
    mode: PlayMode
    onClose: () => void
}

export default function MusicRulesModal({
    game,
    open,
    mode,
    onClose,
}: MusicRulesModalProps) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-[700] flex items-center justify-center bg-black/40 px-4'>
            <div
                className='w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='music-rules-title'
            >
                <h2 id='music-rules-title' className='text-2xl font-bold'>
                    How to play
                </h2>
                <MusicRules game={game} mode={mode} />
                <button
                    type='button'
                    onClick={onClose}
                    className='mt-6 w-full cursor-pointer rounded-full bg-pink-500 py-3 font-semibold text-white'
                >
                    Close
                </button>
            </div>
        </div>
    )
}
