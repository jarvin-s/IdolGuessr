'use client'

import { useState } from 'react'
import localFont from 'next/font/local'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ActiveSurvey } from '@/lib/supabase'
import PinkButton from '../ui/PinkButton'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

const OTHER_LIMIT = 200

export default function SurveyModal({
    open,
    survey,
    onDismiss,
    onSubmit,
}: {
    open: boolean
    survey: ActiveSurvey
    onDismiss: () => void
    onSubmit: (answer: {
        optionId: string | null
        otherText: string | null
    }) => Promise<boolean>
}) {
    const reducedMotion = useReducedMotion()
    const [choice, setChoice] = useState<string | null>(null)
    const [other, setOther] = useState('')
    const [phase, setPhase] = useState<'ask' | 'thanks' | 'unsaved'>('ask')
    const [saving, setSaving] = useState(false)

    const otherText = other.trim()
    const canSubmit =
        choice === 'other' ? otherText.length > 0 : choice != null

    const submit = async () => {
        if (!canSubmit || saving) return
        setSaving(true)
        const saved = await onSubmit(
            choice === 'other'
                ? { optionId: null, otherText }
                : { optionId: choice, otherText: null }
        )
        setSaving(false)
        setPhase(saved ? 'thanks' : 'unsaved')
    }

    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    className='fixed inset-0 z-[720] flex items-center justify-center bg-black/40 p-4'
                    initial={reducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.16 }}
                >
                    <motion.div
                        className='relative w-full max-w-md rounded-md border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900'
                        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                        transition={{ duration: reducedMotion ? 0 : 0.18 }}
                        role='dialog'
                        aria-modal='true'
                        aria-labelledby='survey-title'
                    >
                        <button
                            type='button'
                            onClick={onDismiss}
                            className='absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                            aria-label='Close survey'
                        >
                            <svg
                                className='h-4 w-4 text-gray-600 dark:text-zinc-400'
                                fill='none'
                                stroke='currentColor'
                                viewBox='0 0 24 24'
                            >
                                <path
                                    strokeLinecap='round'
                                    strokeLinejoin='round'
                                    strokeWidth={2}
                                    d='M6 18L18 6M6 6l12 12'
                                />
                            </svg>
                        </button>

                        {phase === 'ask' ? (
                            <>
                                <h2
                                    id='survey-title'
                                    className='pr-8 text-lg font-medium'
                                >
                                    {survey.question}
                                </h2>
                                <div
                                    className='mt-4 space-y-1'
                                    role='radiogroup'
                                    aria-label={survey.question}
                                >
                                    {survey.options.map((option) => (
                                        <label
                                            key={option.id}
                                            className='flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1.5 text-sm'
                                        >
                                            <input
                                                type='radio'
                                                name='survey-choice'
                                                value={option.id}
                                                checked={choice === option.id}
                                                onChange={() => setChoice(option.id)}
                                                className='mt-0.5 h-4 w-4 shrink-0 accent-pink-500'
                                            />
                                            <span>{option.label}</span>
                                        </label>
                                    ))}
                                    {survey.allow_other ? (
                                        <label className='flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1.5 text-sm'>
                                            <input
                                                type='radio'
                                                name='survey-choice'
                                                value='other'
                                                checked={choice === 'other'}
                                                onChange={() => setChoice('other')}
                                                className='mt-0.5 h-4 w-4 shrink-0 accent-pink-500'
                                            />
                                            <span>Other</span>
                                        </label>
                                    ) : null}
                                </div>
                                {choice === 'other' ? (
                                    <label className='mt-3 block'>
                                        <span className='sr-only'>Your idea</span>
                                        <textarea
                                            value={other}
                                            onChange={(event) =>
                                                setOther(event.target.value.slice(0, OTHER_LIMIT))
                                            }
                                            rows={3}
                                            placeholder='What would you like to play?'
                                            className='w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:ring-2 focus:ring-pink-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950'
                                        />
                                        <span className='mt-1 block text-right text-xs text-zinc-400'>
                                            {other.length}/{OTHER_LIMIT}
                                        </span>
                                    </label>
                                ) : null}
                                <button
                                    type='button'
                                    onClick={() => void submit()}
                                    disabled={!canSubmit || saving}
                                    className='mt-2 w-full cursor-pointer rounded-full bg-pink-500 px-4 py-2 font-medium text-white transition-colors hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-pink-400'
                                >
                                    {saving ? 'Saving...' : 'Submit'}
                                </button>
                            </>
                        ) : (
                            <div className='py-6 pr-8 text-center'>
                                <h2
                                    id='survey-title'
                                    className={`${proximaNovaBold.className} text-xl uppercase`}
                                >
                                    {phase === 'thanks' ? 'Feedback saved' : 'Not saved'}
                                </h2>
                                <p className='mt-2 text-sm text-zinc-400'>
                                    {phase === 'thanks'
                                        ? 'Thank you! We won\'t ask again.'
                                        : 'We couldn\'t save that, and we won\'t ask again.'}
                                </p>
                                <PinkButton
                                    onClick={onDismiss}
                                    className='mt-4'
                                >
                                    Close
                                </PinkButton>
                            </div>
                        )}
                    </motion.div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
