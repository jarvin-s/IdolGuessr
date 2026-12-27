'use client'

import { useEffect, useMemo, useState } from 'react'
import GuessList from '@/components/encore/GuessList'
import EncoreSearchInput from '@/components/encore/EncoreSearchInput'
import StageBar from '@/components/encore/StageBar'
import PlaybackControls from '@/components/music/PlaybackControls'
import { useSnippetPlayer } from '@/hooks/useSnippetPlayer'
import {
    deriveStageStatuses,
    getEncoreCatalog,
    ENCORE_SKIP_LABELS,
    ENCORE_STAGE_LABELS,
    ENCORE_STAGES,
    type EncoreGuessEntry,
} from '@/lib/encore'
import { filterEncoreCatalog } from '@/lib/encoreFilter'
import type { EncoreCatalogItem } from '@/lib/encoreSearch'
import type { DuelConfig, DuelPublicEncore } from '@/lib/duels/types'

function asEncoreGuesses(value: unknown): EncoreGuessEntry[] {
    if (!Array.isArray(value)) return []
    return value.filter((entry): entry is EncoreGuessEntry => {
        if (!entry || typeof entry !== 'object') return false
        const row = entry as Partial<EncoreGuessEntry>
        return row.type === 'wrong' || row.type === 'skip' || row.type === 'correct'
    })
}

export default function DuelEncoreBoard({
    encore,
    config,
    feedback,
    disabled,
    solved,
    done,
    roundNo,
    onGuess,
    onSkip,
}: {
    encore: DuelPublicEncore
    config: DuelConfig
    feedback: unknown
    disabled: boolean
    solved: boolean
    done: boolean
    roundNo: number
    onGuess: (track: EncoreCatalogItem) => Promise<void>
    onSkip: () => Promise<void>
}) {
    const guesses = useMemo(() => asEncoreGuesses(feedback), [feedback])
    const [catalog, setCatalog] = useState<EncoreCatalogItem[]>([])
    const guessCatalog = useMemo(
        () =>
            filterEncoreCatalog(catalog, {
                groups: config.encore_groups,
                group: config.group,
                gens: config.gens,
                popularOnly: config.encore_pool === 'popular',
            }),
        [catalog, config.encore_groups, config.group, config.gens, config.encore_pool]
    )
    const [pending, setPending] = useState(false)
    const previewUrl = encore.preview_url
    const clipStartMs = encore.clip_start_ms ?? 0
    const clipStartSec = clipStartMs / 1000
    const stage = Math.min(5, guesses.length + (solved || done ? 0 : 1) || 1)
    const currentDuration = ENCORE_STAGES[Math.min(Math.max(stage, 1), 5) - 1]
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
        void getEncoreCatalog()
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

    const submitGuess = async (item: EncoreCatalogItem) => {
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
                    solved || done ? 'Play song preview' : `Play ${ENCORE_STAGE_LABELS[Math.min(Math.max(stage, 1), 5) - 1]} clip`
                }
                stopAriaLabel='Stop clip'
                volume={volume}
                onVolumeChange={setVolume}
                disabled={!previewUrl}
                largePlayButton
                playButtonClassName='bg-pink-600 text-white hover:bg-pink-700'
                className='flex items-center justify-center gap-4'
            />
            {solved || done ? (
                <p className='text-center text-sm font-semibold text-gray-500 dark:text-zinc-400'>
                    {solved ? 'Solved' : 'Out of stages'}
                </p>
            ) : (
                <div className='flex w-full flex-col gap-2.5'>
                    <EncoreSearchInput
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
                        {ENCORE_SKIP_LABELS[Math.min(Math.max(stage, 1), 5) - 1]}
                    </button>
                </div>
            )}
            <GuessList guesses={guesses} />
        </div>
    )
}
