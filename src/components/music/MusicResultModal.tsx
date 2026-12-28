'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import type { MusicGame, PlayMode } from '@/lib/music'
import NextDailyCountdown from '@/components/game/NextDailyCountdown'

export interface MusicResultModalProps {
    game: MusicGame
    open: boolean
    mode: PlayMode
    title: string
    artist: string
    artworkUrl?: string | null
    artworkSlot?: ReactNode
    summary: string
    extraContent?: ReactNode
    dailyCountdown?: { endAt: string; serverNow: string } | null
    inHistory?: boolean
    loading?: boolean
    onNextSong?: () => void
    onPlayAgain?: () => void
    onExitHistory?: () => void
    onPastSongs?: () => void
    infiniteHref?: string
    onClose: () => void
}

export default function MusicResultModal({
    game,
    open,
    mode,
    title,
    artist,
    artworkUrl,
    artworkSlot,
    summary,
    extraContent,
    dailyCountdown,
    inHistory = false,
    loading = false,
    onNextSong,
    onPlayAgain,
    onExitHistory,
    onPastSongs,
    infiniteHref,
    onClose,
}: MusicResultModalProps) {
    const playMore =
        mode === 'daily' && (onPastSongs || infiniteHref) ? (
            <div className='mt-4'>
                <p className='text-sm text-gray-600 dark:text-zinc-400'>
                    Play a past day, or keep going in Infinite.
                </p>
                <div className='mt-3 flex flex-col gap-2'>
                    {onPastSongs ? (
                        <button
                            type='button'
                            onClick={onPastSongs}
                            className='w-full cursor-pointer rounded-full border-2 border-pink-700 py-3 font-semibold text-pink-700 transition-colors hover:bg-pink-700/10'
                        >
                            Past songs
                        </button>
                    ) : null}
                    {infiniteHref ? (
                        <Link
                            href={infiniteHref}
                            className='flex w-full cursor-pointer items-center justify-center rounded-full bg-pink-600 py-3 font-semibold text-white transition-colors hover:bg-pink-700'
                        >
                            Play Infinite
                        </Link>
                    ) : null}
                </div>
            </div>
        ) : null
    if (!open) return null

    return (
        <div className='fixed inset-0 z-[640] flex items-center justify-center overflow-y-auto bg-black/40 p-4'>
            <div
                className='modal-fade-in w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='music-result-title'
            >
                {artworkSlot ? (
                    artworkSlot
                ) : artworkUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={artworkUrl}
                        alt={`${title} artwork`}
                        className='mx-auto h-40 w-40 rounded-lg object-cover shadow-md'
                    />
                ) : null}

                <h2
                    id='music-result-title'
                    className='mt-3 text-2xl font-bold'
                >
                    {title}
                </h2>
                <p className='text-gray-500 dark:text-zinc-400'>{artist}</p>
                <p className='mt-1 text-sm text-gray-500 dark:text-zinc-400'>
                    {summary}
                </p>

                {extraContent}

                {mode === 'daily' && dailyCountdown && !inHistory ? (
                    <>
                        <NextDailyCountdown
                            game={game}
                            endAt={dailyCountdown.endAt}
                            serverNow={dailyCountdown.serverNow}
                        />
                        {playMore}
                        <button
                            type='button'
                            onClick={onClose}
                            className='mt-3 w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black dark:bg-zinc-800 dark:text-white'
                        >
                            Close
                        </button>
                    </>
                ) : mode === 'daily' && inHistory ? (
                    <>
                        {onExitHistory && (
                            <button
                                type='button'
                                onClick={onExitHistory}
                                className='mt-6 w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white dark:bg-white dark:text-black'
                            >
                                Back to today
                            </button>
                        )}
                        {playMore}
                        <button
                            type='button'
                            onClick={onClose}
                            className='mt-3 w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black dark:bg-zinc-800 dark:text-white'
                        >
                            Close
                        </button>
                    </>
                ) : (
                    <div className='mt-6 flex flex-col gap-2'>
                        {onNextSong && (
                            <button
                                type='button'
                                onClick={onNextSong}
                                disabled={loading}
                                className='w-full cursor-pointer rounded-full bg-black py-3 font-semibold text-white disabled:cursor-wait disabled:opacity-60 dark:bg-white dark:text-black'
                            >
                                {loading ? 'Loading…' : 'Next song'}
                            </button>
                        )}
                        {onPlayAgain && (
                            <button
                                type='button'
                                onClick={onPlayAgain}
                                disabled={loading}
                                className='w-full cursor-pointer rounded-full bg-gray-100 py-3 font-semibold text-black disabled:cursor-wait disabled:opacity-60 dark:bg-zinc-800 dark:text-white'
                            >
                                Play again
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}
