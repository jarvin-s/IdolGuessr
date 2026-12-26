'use client'

import Image from 'next/image'
import Link from 'next/link'
import localFont from 'next/font/local'
import copy from 'copy-to-clipboard'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import Confetti from 'react-confetti'
import MaskIcon from '@/components/icons/MaskIcon'
import {
    guessShareLines,
    idolPortrait,
    type ClassicAnswer,
    type ClassicFeedback,
    type ClassicMode,
} from '@/lib/classic'
import { formatShareResult } from '@/utils/shareText'

function InfiniteIcon() {
    return (
        <svg
            xmlns='http://www.w3.org/2000/svg'
            width='16'
            height='16'
            viewBox='0 0 512 512'
            aria-hidden
            className='shrink-0'
        >
            <path
                fill='currentColor'
                d='M382 136c-40.87 0-73.46 20.53-93.6 37.76l-.71.61l-11.47 12.47l25.32 41.61l18.74-18.79C339.89 193.1 361.78 184 382 184c40.8 0 74 32.3 74 72s-33.2 72-74 72c-62 0-104.14-81.95-104.56-82.78C275 240.29 221.56 136 130 136C62.73 136 8 189.83 8 256s54.73 120 122 120c32.95 0 65.38-13.11 93.79-37.92l.61-.54l11.38-12.38l-25.33-41.61l-18.83 18.88C172 319.4 151.26 328 130 328c-40.8 0-74-32.3-74-72s33.2-72 74-72c62 0 104.14 81.95 104.56 82.78C237 271.71 290.44 376 382 376c67.27 0 122-53.83 122-120s-54.73-120-122-120'
            />
        </svg>
    )
}

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export default function ClassicWinModal({
    open,
    mode,
    answer,
    guesses,
    dailyId,
    stats,
    onClose,
    onNext,
    onChangeSettings,
    onPlayAnother,
}: {
    open: boolean
    mode: ClassicMode
    answer: ClassicAnswer | null
    guesses: ClassicFeedback[]
    dailyId: number | null
    stats?: {
        streak: number
        best: number
        average: string | null
        ended?: boolean
    } | null
    onClose: () => void
    onNext?: () => void
    onChangeSettings?: () => void
    onPlayAnother?: () => void
}) {
    const [copied, setCopied] = useState(false)
    const [size, setSize] = useState({ width: 0, height: 0 })
    const portrait = answer ? idolPortrait(answer) : ''
    const gaveUp = guesses.every((guess) => guess.id !== answer?.id)

    useEffect(() => {
        if (!open) return
        document.body.style.overflow = 'hidden'
        const update = () =>
            setSize({ width: window.innerWidth, height: window.innerHeight })
        update()
        window.addEventListener('resize', update)
        return () => {
            document.body.style.overflow = 'unset'
            window.removeEventListener('resize', update)
        }
    }, [open])

    useEffect(() => {
        if (!copied) return
        const id = window.setTimeout(() => setCopied(false), 1500)
        return () => window.clearTimeout(id)
    }, [copied])

    if (!open || !answer) return null

    const share = () => {
        const text = formatShareResult({
            mode: 'Classic',
            number: mode === 'daily' ? dailyId : null,
            result: guessShareLines(guesses),
            guessCount: guesses.length,
        })
        setCopied(copy(text))
    }

    return (
        <>
            {!gaveUp && size.width > 0 && (
                <div className='pointer-events-none fixed inset-0 z-[560]'>
                    <Confetti
                        width={size.width}
                        height={size.height}
                        recycle={false}
                        numberOfPieces={200}
                        gravity={0.3}
                    />
                </div>
            )}
            <div className='hide-scrollbar fixed inset-0 z-[500] flex items-start justify-center overflow-y-auto bg-black/50'>
                <motion.div
                    className='relative w-full max-w-md rounded-md bg-white sm:my-8 dark:bg-zinc-900'
                    role='dialog'
                    aria-modal='true'
                    aria-labelledby='classic-result-title'
                    initial={{ y: -48, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                >
                    <button
                        type='button'
                        onClick={onClose}
                        className='absolute top-4 right-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        aria-label='Close'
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

                    <div className='flex flex-col items-center p-6'>
                        <h2
                            id='classic-result-title'
                            className={`${proximaNovaBold.className} mt-8 mb-1 text-3xl font-extrabold text-black dark:text-zinc-100`}
                        >
                            {gaveUp ? 'NICE TRY!' : 'GOOD JOB!'}
                        </h2>
                        <p className='mb-1 text-base text-gray-700 dark:text-zinc-300'>
                            {gaveUp ? (
                                <>
                                    You failed to guess{' '}
                                    <span className='font-bold text-red-500'>
                                        {answer.name}
                                    </span>
                                </>
                            ) : (
                                <>
                                    You guessed{' '}
                                    <span className='font-bold text-green-400'>
                                        {answer.name}
                                    </span>{' '}
                                    in {guesses.length}{' '}
                                    {guesses.length === 1
                                        ? 'guess!'
                                        : 'guesses!'}
                                </>
                            )}
                        </p>
                        <p className='mb-6 text-sm text-gray-500 dark:text-zinc-400'>
                            {answer.group_name}
                        </p>

                        {stats ? (
                            <div className='mb-6 grid w-full grid-cols-3 gap-2 text-center'>
                                <div>
                                    <div className='text-2xl font-bold text-black dark:text-zinc-100'>
                                        {stats.streak}
                                    </div>
                                    <div className='text-xs text-gray-500 dark:text-zinc-400'>
                                        {stats.ended
                                            ? 'Streak ended'
                                            : 'Streak'}
                                    </div>
                                </div>
                                <div>
                                    <div className='text-2xl font-bold text-black dark:text-zinc-100'>
                                        {stats.best}
                                    </div>
                                    <div className='text-xs text-gray-500 dark:text-zinc-400'>
                                        Best
                                    </div>
                                </div>
                                <div>
                                    <div className='text-2xl font-bold text-black dark:text-zinc-100'>
                                        {stats.average ?? '-'}
                                    </div>
                                    <div className='text-xs text-gray-500 dark:text-zinc-400'>
                                        Average guesses
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {portrait ? (
                            <div className='mb-4 w-full overflow-hidden sm:rounded-lg'>
                                <div className='relative aspect-square w-full'>
                                    <Image
                                        src={portrait}
                                        alt={answer.name}
                                        fill
                                        className='object-cover'
                                        sizes='(max-width: 448px) 100vw, 448px'
                                        unoptimized
                                    />
                                </div>
                            </div>
                        ) : null}

                        {mode === 'daily' ? (
                            <button
                                type='button'
                                onClick={share}
                                className='mb-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-purple-900 px-2 py-2 font-semibold text-white transition-colors hover:bg-green-500 hover:via-pink-500 hover:to-pink-900'
                            >
                                {copied ? (
                                    <motion.svg
                                        key='copied'
                                        initial={{ scale: 0.5, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={{
                                            type: 'spring',
                                            duration: 0.35,
                                            bounce: 0.45,
                                        }}
                                        className='h-5 w-5'
                                        fill='none'
                                        stroke='currentColor'
                                        viewBox='0 0 24 24'
                                        aria-hidden='true'
                                    >
                                        <path
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                            strokeWidth={2}
                                            d='M5 13l4 4L19 7'
                                        />
                                    </motion.svg>
                                ) : (
                                    <span
                                        aria-hidden
                                        className='inline-block h-5 w-5 bg-current mask-contain mask-center mask-no-repeat'
                                        style={{
                                            maskImage: 'url(/icons/copy.svg)',
                                            WebkitMaskImage:
                                                'url(/icons/copy.svg)',
                                        }}
                                    />
                                )}
                                {copied ? 'Copied' : 'Copy results'}
                            </button>
                        ) : null}
                        {onPlayAnother ? (
                            <button
                                type='button'
                                onClick={onPlayAnother}
                                className='mb-3 w-full cursor-pointer rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-purple-900 px-2 py-2 text-base font-bold text-white'
                            >
                                Play another idol
                            </button>
                        ) : mode === 'daily' ? (
                            <div className='grid w-full grid-cols-2 gap-2'>
                                <Link
                                    href='/visual'
                                    className='flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gray-100 px-2 py-2 text-center text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                                >
                                    <MaskIcon src='/icons/image.svg' size={16} />
                                    Play visual
                                </Link>
                                <Link
                                    href='/classic/infinite'
                                    className='flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gray-100 px-2 py-2 text-center text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                                >
                                    <InfiniteIcon />
                                    Play infinite
                                </Link>
                            </div>
                        ) : (
                            <button
                                type='button'
                                onClick={onNext}
                                className='mb-3 w-[200px] cursor-pointer rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-purple-900 px-2 py-2 text-base font-bold text-white transition-colors hover:bg-green-500 hover:via-pink-500 hover:to-pink-900'
                            >
                                NEXT IDOL
                            </button>
                        )}
                        {onChangeSettings ? (
                            <button
                                type='button'
                                onClick={onChangeSettings}
                                className='mb-3 w-[200px] cursor-pointer rounded-full bg-gray-100 px-2 py-2 font-semibold text-gray-800 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                            >
                                Change settings
                            </button>
                        ) : null}
                    </div>
                </motion.div>
            </div>
        </>
    )
}
