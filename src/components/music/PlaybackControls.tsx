'use client'

import type { ReactNode } from 'react'

export function PlayIcon({ className }: { className?: string }) {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden='true'
            className={className}
        >
            <path d='M8 5.14v13.72a1 1 0 0 0 1.5.86l11.04-6.86a1 1 0 0 0 0-1.72L9.5 4.28A1 1 0 0 0 8 5.14Z' />
        </svg>
    )
}

export function PauseIcon({ className }: { className?: string }) {
    return (
        <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden='true'
            className={className}
        >
            <rect x='6' y='5' width='4' height='14' rx='1' />
            <rect x='14' y='5' width='4' height='14' rx='1' />
        </svg>
    )
}

export interface PlaybackControlsProps {
    playing: boolean
    onTogglePlay: () => void
    playAriaLabel?: string
    stopAriaLabel?: string
    volume: number
    onVolumeChange: (volume: number) => void
    disabled?: boolean
    leftSlot?: ReactNode
    largePlayButton?: boolean
    playButtonClassName?: string
    className?: string
}

export default function PlaybackControls({
    playing,
    onTogglePlay,
    playAriaLabel = 'Play clip',
    stopAriaLabel = 'Stop clip',
    volume,
    onVolumeChange,
    disabled = false,
    leftSlot,
    largePlayButton = false,
    playButtonClassName = 'bg-black text-white dark:bg-white dark:text-black',
    className = 'mt-2 flex items-center justify-center gap-3',
}: PlaybackControlsProps) {
    return (
        <div className={className}>
            {leftSlot}
            <button
                type='button'
                onClick={onTogglePlay}
                disabled={disabled}
                aria-label={playing ? stopAriaLabel : playAriaLabel}
                className={`flex cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${playButtonClassName} ${
                    largePlayButton ? 'h-20 w-20 shadow-md' : 'h-7 w-7'
                }`}
            >
                {playing ? (
                    <PauseIcon className={largePlayButton ? 'h-10 w-10' : undefined} />
                ) : (
                    <PlayIcon className={largePlayButton ? 'h-10 w-10' : undefined} />
                )}
            </button>
            <label className='flex items-center gap-3'>
                <span className='text-sm text-gray-500 dark:text-zinc-400'>
                    Volume
                </span>
                <input
                    type='range'
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(volume * 100)}
                    onChange={(event) =>
                        onVolumeChange(Number(event.target.value) / 100)
                    }
                    className='h-2 w-24 cursor-pointer accent-black dark:accent-white'
                />
            </label>
        </div>
    )
}
