'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import ColorLegend from '@/components/classic/ColorLegend'
import GuessGrid from '@/components/classic/GuessGrid'
import IdolSearchInput from '@/components/classic/IdolSearchInput'
import {
    getClassicPool,
    matchesClassicGroup,
    parseClassicFeedbackList,
    type ClassicCandidate,
} from '@/lib/classic'
import type { DuelConfig } from '@/lib/duels/types'
import { useClassicLayout } from '@/utils/classicLayout'
import { isActiveInfiniteGenFilter } from '@/utils/genFilter'

export default function DuelClassicBoard({
    config,
    feedback,
    disabled,
    solved,
    roundNo,
    onGuess,
}: {
    config: DuelConfig
    feedback: unknown
    disabled: boolean
    solved: boolean
    roundNo: number
    onGuess: (idol: ClassicCandidate) => Promise<void>
}) {
    const { cards } = useClassicLayout()
    const [pool, setPool] = useState<ClassicCandidate[]>([])
    const [pending, setPending] = useState(false)
    const [newestId, setNewestId] = useState<number | null>(null)
    const seen = useRef(0)
    const guesses = useMemo(() => parseClassicFeedbackList(feedback), [feedback])
    const guessCount = useRef(0)
    guessCount.current = guesses.length
    const used = guesses.length

    useEffect(() => {
        let cancelled = false
        void getClassicPool()
            .then((idols) => {
                if (!cancelled) setPool(idols)
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        seen.current = guessCount.current
        setNewestId(null)
        setPending(false)
    }, [roundNo])

    useEffect(() => {
        if (guesses.length > seen.current) {
            setNewestId(guesses[guesses.length - 1]?.id ?? null)
        }
        seen.current = guesses.length
    }, [guesses])

    const suggestions = useMemo(() => {
        if (config.groups.length > 0) {
            const allowed = new Set(config.groups)
            return pool.filter((idol) => allowed.has(idol.groupName))
        }
        const gens = isActiveInfiniteGenFilter(config.gens) ? config.gens : null
        return pool.filter((idol) => {
            if (!matchesClassicGroup(idol, config.group)) return false
            if (!gens) return true
            return idol.gen != null && gens.includes(idol.gen)
        })
    }, [pool, config.group, config.gens, config.groups])

    const pick = async (idol: ClassicCandidate) => {
        if (pending || disabled || solved) return
        setNewestId(idol.id)
        setPending(true)
        try {
            await onGuess(idol)
        } catch {
            setNewestId(null)
        } finally {
            setPending(false)
        }
    }

    const status = solved ? 'Solved' : 'Faster solves and fewer guesses score more'

    return (
        <div className='w-full min-w-0'>
            <div className='mb-3 flex items-center justify-between gap-3 text-sm'>
                <span className='font-semibold'>
                    {used === 0 ? 'No guesses yet' : `Guess ${used}`}
                </span>
                <span className='text-right text-gray-500 dark:text-zinc-400'>{status}</span>
            </div>
            <div className='mx-auto w-full max-w-md'>
                <IdolSearchInput
                    key={roundNo}
                    pool={suggestions}
                    excludedIds={guesses.map((guess) => guess.id)}
                    disabled={disabled || pending || solved || pool.length === 0}
                    pending={pending}
                    success={solved}
                    keepGuess={solved}
                    lockedName={solved ? (guesses[guesses.length - 1]?.name ?? '') : ''}
                    onPick={(idol) => void pick(idol)}
                />
            </div>
            <ColorLegend />
            <GuessGrid
                guesses={guesses}
                newestId={newestId}
                fit={!cards}
                cards={cards}
            />
        </div>
    )
}
