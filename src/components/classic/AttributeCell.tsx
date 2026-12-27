'use client'

import type { AttributeStatus } from '@/lib/classic'
import { COUNTRIES } from '@/components/classic/countries'
import FeedbackIcon, {
    type FeedbackMark,
} from '@/components/theme/FeedbackIcon'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import { feedbackPalette } from '@/lib/feedbackPalette'
import { motion } from 'motion/react'
import Image from 'next/image'
import { useLayoutEffect, useRef } from 'react'

function markFor(status: AttributeStatus): FeedbackMark | null {
    if (status === 'correct' || status === 'partial' || status === 'wrong')
        return status
    return null
}

function formatHeight(value: string | number) {
    const cm = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(cm)) return String(value)
    const totalInches = Math.round(cm / 2.54)
    const feet = Math.floor(totalInches / 12)
    const inches = totalInches % 12
    return `${cm}cm/${feet}'${inches}`
}

function positionWordHit(word: string, matched: string[]) {
    const token = word.trim().toLowerCase()
    return matched.some((part) => part.trim().toLowerCase() === token)
}

function PositionsValue({
    value,
    matched,
    matchedClass,
}: {
    value: string
    matched?: string[]
    matchedClass: string
}) {
    const roles = (matched ?? []).map((part) => part.trim()).filter(Boolean)
    const parts = value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
    const markWords =
        parts.length > 1 ||
        parts.some((part) => {
            const words = part.split(/\s+/).filter(Boolean)
            const hits = words.filter((word) => positionWordHit(word, roles))
            return hits.length > 0 && hits.length < words.length
        })
    return (
        <span className='flex flex-col items-center gap-1'>
            {parts.map((part) => {
                const words = part.split(/\s+/).filter(Boolean)
                const hits = words.filter((word) =>
                    positionWordHit(word, roles)
                )
                const partial =
                    roles.length > 0 &&
                    hits.length > 0 &&
                    hits.length < words.length
                const missed = roles.length > 0 && hits.length === 0
                return (
                    <span key={part} className={missed ? 'opacity-40' : ''}>
                        {words.map((word, index) => {
                            const correct = markWords && hits.includes(word)
                            return (
                                <span key={`${word}-${index}`}>
                                    {index > 0 ? ' ' : ''}
                                    <span
                                        className={
                                            correct
                                                ? `rounded-md px-1.5 py-0.5 text-white ${matchedClass}`
                                                : partial
                                                  ? 'opacity-40'
                                                  : ''
                                        }
                                    >
                                        {word}
                                    </span>
                                </span>
                            )
                        })}
                    </span>
                )
            })}
        </span>
    )
}

function NationalityValue({
    value,
    matched,
    matchedClass,
    compact = false,
}: {
    value: string
    matched?: string[]
    matchedClass: string
    compact?: boolean
}) {
    const parts = value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
    const hits = new Set(
        (matched ?? []).map((part) => part.trim().toLowerCase())
    )
    const split =
        parts.length > 1 &&
        hits.size > 0 &&
        parts.some((part) => !hits.has(part.toLowerCase()))
    return (
        <span className='flex flex-col items-center gap-1'>
            {parts.map((part) => {
                const country = COUNTRIES[part]
                const correct = split && hits.has(part.toLowerCase())
                const fade = split && !correct ? 'opacity-40' : ''
                const label = country?.name ?? part
                const sizeClass = compact
                    ? 'text-xs leading-none md:text-sm'
                    : 'text-xs leading-none'
                const labelClass = correct
                    ? `rounded-md px-1.5 py-0.5 font-semibold text-white ${sizeClass} ${matchedClass}`
                    : sizeClass
                if (!country) {
                    return (
                        <span key={part} className={fade}>
                            <span className={labelClass}>{label}</span>
                        </span>
                    )
                }
                return (
                    <span
                        key={part}
                        className={`flex flex-col items-center gap-0.5 ${fade}`}
                    >
                        <Image
                            src={`/flags/${country.code}.svg`}
                            alt={country.name}
                            width={0}
                            height={0}
                            className={
                                compact ? 'h-8 w-8 md:h-9 md:w-9' : 'h-10 w-10'
                            }
                        />
                        <span className={labelClass}>{label}</span>
                    </span>
                )
            })}
        </span>
    )
}

export function formatAttribute(key: string, value: string | number | null) {
    if (value == null || value === '') return '—'
    if (key === 'height') return formatHeight(value)
    return String(value)
}

function OneLineValue({ value }: { value: string }) {
    const ref = useRef<HTMLSpanElement>(null)

    useLayoutEffect(() => {
        const el = ref.current
        const parent = el?.parentElement
        if (!el || !parent) return

        let cancelled = false
        const fit = () => {
            if (cancelled) return
            el.style.fontSize = ''
            const maxWidth = parent.clientWidth
            if (maxWidth <= 0) return
            let size = Number.parseFloat(getComputedStyle(el).fontSize)
            const min = 8
            while (el.scrollWidth > maxWidth && size > min) {
                size = Math.round((size - 0.5) * 10) / 10
                el.style.fontSize = `${size}px`
            }
        }

        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(parent)
        void document.fonts?.ready.then(fit)
        return () => {
            cancelled = true
            observer.disconnect()
        }
    }, [value])

    return (
        <span ref={ref} className='block whitespace-nowrap'>
            {value}
        </span>
    )
}

export default function AttributeCell({
    column,
    value,
    status,
    matched,
    animate = false,
    flipMs = 850,
    delay = 0,
    onFlipEnd,
    label,
    layout = 'tile',
}: {
    column: string
    value: string | number | null
    status: AttributeStatus
    matched?: string[]
    animate?: boolean
    flipMs?: number
    delay?: number
    onFlipEnd?: () => void
    label?: string
    layout?: 'tile' | 'card'
}) {
    const { colorblind, attributeIcons } = useColorblind()
    const palette = feedbackPalette(colorblind)
    const direction =
        status === 'higher' ? 'up' : status === 'lower' ? 'down' : null
    const mark = attributeIcons ? markFor(status) : null
    const showNationality =
        column === 'nationality' && typeof value === 'string' && value !== ''
    const showPositions =
        column === 'positions' &&
        status === 'partial' &&
        typeof value === 'string' &&
        value !== ''
    const card = layout === 'card'

    return (
        <motion.div
            className={card ? 'relative h-full w-full' : 'relative h-30 w-full'}
            style={{ transformStyle: 'preserve-3d' }}
            initial={animate ? { rotateY: 180 } : false}
            animate={{ rotateY: 0 }}
            transition={{
                duration: flipMs / 1000,
                delay: delay / 1000,
                ease: 'easeInOut',
            }}
            onAnimationComplete={animate ? onFlipEnd : undefined}
        >
            <div
                className={
                    card
                        ? `relative flex h-full min-h-[4.75rem] flex-col items-center overflow-hidden rounded-xl px-1.5 pt-2 pb-2 text-center text-white md:min-h-[5.5rem] md:px-2 md:pt-2.5 md:pb-2.5 ${palette[status]}`
                        : `absolute inset-0 flex items-center justify-center overflow-hidden rounded-md px-2 text-center text-sm font-semibold text-white ${palette[status]}`
                }
                style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                }}
            >
                {direction && (
                    <span
                        aria-hidden
                        className='pointer-events-none absolute inset-0 bg-black/60 mask-contain mask-center mask-no-repeat'
                        style={{
                            maskImage: 'url(/icons/arrow.svg)',
                            WebkitMaskImage: 'url(/icons/arrow.svg)',
                            transform:
                                direction === 'down'
                                    ? 'rotate(180deg) scale(1.45)'
                                    : 'scale(1.45)',
                        }}
                    />
                )}
                {mark && (
                    <span className='absolute top-1 right-1 z-10 text-white'>
                        <FeedbackIcon mark={mark} className='h-3.5 w-3.5' />
                    </span>
                )}
                {card && label ? (
                    <span
                        className={`relative z-10 w-full shrink-0 text-[9px] leading-none tracking-[0.14em] uppercase md:text-xs`}
                    >
                        {label}
                    </span>
                ) : null}
                <span
                    className={`relative z-10 min-w-0 leading-tight wrap-break-word ${card ? 'flex w-full flex-1 items-center justify-center text-lg font-bold' : ''}`}
                >
                    {showNationality ? (
                        <NationalityValue
                            value={value}
                            matched={matched}
                            matchedClass={palette.matched}
                            compact={card}
                        />
                    ) : showPositions ? (
                        <PositionsValue
                            value={value}
                            matched={matched}
                            matchedClass={palette.matched}
                        />
                    ) : column === 'group' ? (
                        <OneLineValue value={formatAttribute(column, value)} />
                    ) : (
                        formatAttribute(column, value)
                    )}
                </span>
            </div>
            {animate && (
                <div
                    aria-hidden
                    className={`absolute inset-0 border border-zinc-300 bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 ${card ? 'rounded-xl' : 'rounded-md'}`}
                    style={{
                        transform: 'rotateY(180deg)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                    }}
                />
            )}
        </motion.div>
    )
}
