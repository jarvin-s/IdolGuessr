'use client'

import { useEffect, useMemo, useState } from 'react'
import GuessList from '@/components/song/GuessList'
import SongSearchInput from '@/components/song/SongSearchInput'
import StageBar from '@/components/song/StageBar'
import PlaybackControls from '@/components/music/PlaybackControls'
import { useSnippetPlayer } from '@/hooks/useSnippetPlayer'
import {
    deriveStageStatuses,
    getSongCatalog,
    SONG_SKIP_LABELS,
    SONG_STAGE_LABELS,
    SONG_STAGES,
    type SongGuessEntry,
} from '@/lib/song'
import { filterSongCatalog } from '@/lib/songFilter'
import type { SongCatalogItem } from '@/lib/songSearch'
import type { DuelConfig, DuelPublicSong } from '@/lib/duels/types'

function asSongGuesses(value: unknown): SongGuessEntry[] {
    if (!Array.isArray(value)) return []
    return value.filter((entry): entry is SongGuessEntry => {
        if (!entry || typeof entry !== 'object') return false
        const row = entry as Partial<SongGuessEntry>
        return row.type === 'wrong' || row.type === 'skip' || row.type === 'correct'
    })
}

export default function DuelSongBoard({
    song,
    config,
    feedback,
    disabled,
    solved,
    done,
    roundNo,
    onGuess,
    onSkip,
}: {
    song: DuelPublicSong
    config: DuelConfig
    feedback: unknown
    disabled: boolean
    solved: boolean
    done: boolean
    roundNo: number
    onGuess: (track: SongCatalogItem) => Promise<void>
    onSkip: () => Promise<void>
}) {
    const guesses = useMemo(() => asSongGuesses(feedback), [feedback])
    const [catalog, setCatalog] = useState<SongCatalogItem[]>([])
    const guessCatalog = useMemo(
        () =>
            filterSongCatalog(catalog, {
                groups: config.song_groups,
                group: config.group,
                gens: config.gens,
            }),
        [catalog, config.song_groups, config.group, config.gens]
    )
    const [pending, setPending] = useState(false)
    const previewUrl = song.preview_url
    const clipStartMs = song.clip_start_ms ?? 0
    const clipStartSec = clipStartMs / 1000
    const stage = Math.min(5, guesses.length + (solved || done ? 0 : 1) || 1)
    const currentDuration = SONG_STAGES[Math.min(Math.max(stage, 1), 5) - 1]
    const stageStatuses = useMemo(() => deriveStageStatuses(guesses), [guesses])
    const excludedIds = useMemo(() => {
        const ids = new Set<number>()
        for (const guess of guesses) {
            if (typeof guess.track_id === 'number') ids.add(guess.track_id)
        }
        return ids
    }, [guesses])
    const locked = disabled || pending || solved || done

    const { playRange, position, stop, playing, volume, setVolume, unlock } = useSnippetPlayer(previewUrl, {
        stopWhenHidden: true,
    })

    useEffect(() => {
        setPending(false)
        stop()
    }, [roundNo, stop])

    useEffect(() => {
        let cancelled = false
        void getSongCatalog()
            .then((items) => {
                if (!cancelled) setCatalog(items)
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [])

    const togglePlay = () => {
        if (playing) {
            stop()
            return
        }
        void unlock()
        playRange(clipStartSec, solved || done ? 15 : currentDuration, clipStartMs === 0)
    }

    const submitGuess = async (item: SongCatalogItem) => {
        if (locked) return
        setPending(true)
        stop()
        try {
            await onGuess(item)
        } finally {
            setPending(false)
        }
    }

    const skip = async () => {
        if (locked) return
        setPending(true)
        stop()
        try {
            await onSkip()
        } finally {
            setPending(false)
        }
    }

    return (
        <div className='mx-auto flex w-full max-w-md flex-col gap-3'>
            <StageBar
                stage={Math.min(Math.max(stage, 1), 5)}
                statuses={stageStatuses}
                playing={playing}
                getPosition={position}
            />
            <PlaybackControls
                playing={playing}
                onTogglePlay={togglePlay}
                playAriaLabel={
                    solved || done ? 'Play song preview' : `Play ${SONG_STAGE_LABELS[Math.min(Math.max(stage, 1), 5) - 1]} clip`
                }
                stopAriaLabel='Stop clip'
                volume={volume}
                onVolumeChange={setVolume}
                disabled={!previewUrl}
                largePlayButton
                className='flex items-center justify-center gap-4'
            />
            {solved || done ? (
                <p className='text-center text-sm font-semibold text-gray-500 dark:text-zinc-400'>
                    {solved ? 'Solved' : 'Out of stages'}
                </p>
            ) : (
                <div className='flex w-full flex-col gap-2.5'>
                    <SongSearchInput
                        catalog={guessCatalog}
                        excludedIds={excludedIds}
                        disabled={locked || guessCatalog.length === 0}
                        submitting={pending}
                        onSubmit={(item) => void submitGuess(item)}
                    />
                    <button
                        type='button'
                        onClick={() => void skip()}
                        disabled={locked}
                        className='w-full cursor-pointer rounded-full border-2 border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800'
                    >
                        {SONG_SKIP_LABELS[Math.min(Math.max(stage, 1), 5) - 1]}
                    </button>
                </div>
            )}
            <GuessList guesses={guesses} />
        </div>
    )
}
