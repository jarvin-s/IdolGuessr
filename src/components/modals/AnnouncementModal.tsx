'use client'

import { useState } from 'react'
import localFont from 'next/font/local'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

const PLAYTEST_URL = 'https://idolguessr-multiplayer.vercel.app/'

export default function AnnouncementModal() {
    const [isOpen, setIsOpen] = useState(true)

    if (!isOpen) return null

    return (
        <div className='fixed inset-0 z-[600] flex items-center justify-center bg-black/40 p-4'>
            <div className='modal-fade-in relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 dark:bg-zinc-900'>
                <button
                    onClick={() => setIsOpen(false)}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    aria-label='Close announcement'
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

                <h1 className={`${proximaNovaBold.className} pr-10 text-2xl`}>
                    Interested in playtesting? 👀
                </h1>
                <p className='mt-4 text-lg leading-relaxed'>
                    Go to{' '}
                    <a
                        href={PLAYTEST_URL}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='font-medium text-pink-600 underline underline-offset-2 hover:text-pink-700'
                    >
                        this link
                    </a>{' '}
                    to test IdolGuessr multiplayer! Keep in mind this is
                    testing so expect bugs.
                </p>
                <p className='mt-4 text-lg leading-relaxed'>
                    If you have any issues, please open a support ticket and
                    I&apos;ll get back to you as soon as possible.
                </p>

                <button
                    onClick={() => setIsOpen(false)}
                    className='mt-6 w-full cursor-pointer rounded-full bg-pink-500 px-4 py-2 font-medium text-white transition-colors hover:bg-pink-600'
                >
                    Got it
                </button>
            </div>
        </div>
    )
}
