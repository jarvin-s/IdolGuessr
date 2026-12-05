'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import localFont from 'next/font/local'
import copy from 'copy-to-clipboard'
import { useEffect, useState } from 'react'
import DuelInviteQr from '@/components/duels/DuelInviteQr'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export default function DuelLobbyInvite({
    code,
    partyTitle,
}: {
    code: string
    partyTitle: string
}) {
    const reduce = useReducedMotion()
    const [copied, setCopied] = useState(false)
    const [joinLabel, setJoinLabel] = useState('idolguessr.fun/party')
    const [origin, setOrigin] = useState('https://idolguessr.fun')
    const partyCode = code.toUpperCase()
    const inviteUrl = `${origin}/party/${partyCode}`

    useEffect(() => {
        setJoinLabel(`${siteHost(window.location.host)}/party`)
        setOrigin(siteOrigin(window.location.origin))
    }, [])

    useEffect(() => {
        if (!copied) return
        const timeout = window.setTimeout(() => setCopied(false), 1600)
        return () => window.clearTimeout(timeout)
    }, [copied])

    const copyInvite = () => {
        copy(inviteUrl)
        setCopied(true)
    }

    return (
        <div className='flex min-w-0 items-start gap-3 md:gap-6'>
            <button
                type='button'
                onClick={copyInvite}
                title='Copy invite link'
                aria-label={
                    copied
                        ? 'Invite link copied'
                        : `Copy invite link for party ${partyCode}`
                }
                className='group flex w-full min-w-0 cursor-pointer flex-col items-stretch gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-600 md:flex-row md:items-start md:justify-between md:gap-6'
            >
                <span className='flex min-w-0 flex-1 flex-col'>
                    <span className='truncate text-xs font-medium tracking-wide text-gray-400 uppercase dark:text-zinc-400'>
                        {partyTitle}
                    </span>
                    <span className='mt-1 flex min-h-8 min-w-0 items-center gap-2 md:min-h-12 md:gap-2.5'>
                        <LinkIcon className='text-gray-400 transition-colors duration-150 group-hover:text-black dark:text-white/65 dark:group-hover:text-white' />
                        <AnimatePresence mode='popLayout' initial={false}>
                            <motion.span
                                key={copied ? 'copied' : 'link'}
                                initial={
                                    reduce
                                        ? { opacity: 0 }
                                        : { opacity: 0, y: 6 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={
                                    reduce
                                        ? { opacity: 0 }
                                        : { opacity: 0, y: -6 }
                                }
                                transition={{
                                    duration: reduce ? 0.12 : 0.18,
                                }}
                                className={`${proximaNovaBold.className} min-w-0 flex-1 truncate bg-gradient-to-b from-zinc-800 to-zinc-500 bg-clip-text text-lg leading-none tracking-tight text-transparent italic transition-[background] duration-150 group-hover:from-black group-hover:to-zinc-700 md:text-3xl dark:from-white dark:to-[#c5c0ef] dark:group-hover:from-white dark:group-hover:to-white`}
                            >
                                {copied ? 'COPIED' : joinLabel.toUpperCase()}
                            </motion.span>
                        </AnimatePresence>
                    </span>
                </span>
                <span className='flex shrink-0 flex-col items-start'>
                    <span className='text-[11px] font-bold tracking-[0.16em] text-pink-600 uppercase'>
                        Party code:
                    </span>
                    <span className='mt-1 flex gap-1 sm:gap-1.5'>
                        {partyCode.split('').map((char, index) => (
                            <span
                                key={`${char}-${index}`}
                                className={`${proximaNovaBold.className} flex h-9 w-7 items-center justify-center rounded-md bg-black text-lg text-pink-600 ring-1 ring-black/15 transition duration-150 group-hover:ring-pink-600 sm:h-12 sm:w-10 sm:text-2xl dark:ring-white/15 dark:group-hover:ring-pink-600`}
                            >
                                {char}
                            </span>
                        ))}
                    </span>
                </span>
            </button>
            <DuelInviteQr
                inviteUrl={inviteUrl}
                copied={copied}
                code={partyCode}
                onCopy={copyInvite}
            />
        </div>
    )
}

function siteHost(host: string) {
    return host.replace(/^www\./i, '')
}

function siteOrigin(origin: string) {
    return origin.replace(/^(https?:\/\/)www\./i, '$1')
}

function LinkIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            className={`h-5 w-5 shrink-0 md:h-6 md:w-6 lg:h-7 lg:w-7 ${className}`}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.25'
            aria-hidden
        >
            <path
                strokeLinecap='round'
                d='M10 13a5 5 0 0 0 7.5.4l2.1-2.1a5 5 0 0 0-7.1-7.1L11.2 5.5'
            />
            <path
                strokeLinecap='round'
                d='M14 11a5 5 0 0 0-7.5-.4l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.3-1.3'
            />
        </svg>
    )
}
