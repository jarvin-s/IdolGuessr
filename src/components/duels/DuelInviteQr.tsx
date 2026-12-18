'use client'

import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'

export default function DuelInviteQr({
    inviteUrl,
    code,
}: {
    inviteUrl: string
    code: string
}) {
    const [open, setOpen] = useState(false)

    useEffect(() => {
        if (!open) return
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open])

    return (
        <>
            <button
                type='button'
                onClick={() => setOpen(true)}
                title='Show QR code'
                aria-label={`Show QR code for party ${code}`}
                className='flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-black/5 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-white'
            >
                <QrIcon />
            </button>
            <AnimatePresence>
                {open ? (
                    <motion.div
                        key='duel-invite-qr'
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setOpen(false)}
                        className='fixed inset-0 z-600 flex items-center justify-center bg-black/50 px-4'
                    >
                        <motion.div
                            initial={{ scale: 0.96, y: 8 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.96, y: 8 }}
                            transition={{ duration: 0.15 }}
                            onClick={(event) => event.stopPropagation()}
                            role='dialog'
                            aria-modal='true'
                            aria-label={`QR code for party ${code}`}
                            className='flex flex-col items-center rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-900'
                        >
                            <div className='rounded-xl bg-white p-3 ring-1 ring-black/10'>
                                <QRCodeSVG
                                    value={inviteUrl}
                                    size={224}
                                    marginSize={0}
                                    className='h-48 w-48 sm:h-56 sm:w-56'
                                />
                            </div>
                            <p className='mt-4 text-xs font-semibold tracking-[0.14em] text-gray-400 uppercase dark:text-zinc-500'>
                                Scan to join
                            </p>
                            <p className='mt-1 text-2xl font-bold tracking-[0.2em] text-pink-600 dark:text-pink-500'>
                                {code}
                            </p>
                            <button
                                type='button'
                                onClick={() => setOpen(false)}
                                className='mt-4 w-full cursor-pointer rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                            >
                                Close
                            </button>
                        </motion.div>
                    </motion.div>
                ) : null}
            </AnimatePresence>
        </>
    )
}

function QrIcon() {
    return (
        <svg
            className='h-4 w-4'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            aria-hidden
        >
            <rect x='3' y='3' width='7' height='7' rx='1' />
            <rect x='14' y='3' width='7' height='7' rx='1' />
            <rect x='3' y='14' width='7' height='7' rx='1' />
            <path
                strokeLinecap='round'
                d='M14 14h3v3M21 14v.01M14 21h.01M17.5 21H21v-3.5'
            />
        </svg>
    )
}
