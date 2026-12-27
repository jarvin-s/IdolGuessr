'use client'

import FeedbackIcon from '@/components/theme/FeedbackIcon'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import { feedbackPalette } from '@/lib/feedbackPalette'

export default function StatusMark({
    kind,
    className = '',
}: {
    kind: 'correct' | 'wrong'
    className?: string
}) {
    const { colorblind } = useColorblind()
    const palette = feedbackPalette(colorblind)
    const correct = kind === 'correct'
    return (
        <span
            className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full ${
                correct
                    ? `${palette.dotCorrect} text-white`
                    : 'bg-zinc-950 text-red-500'
            } ${className}`}
            aria-label={correct ? 'Correct' : 'Incorrect'}
        >
            {correct ? (
                <FeedbackIcon mark='correct' className='h-3 w-3' />
            ) : (
                '✕'
            )}
        </span>
    )
}
