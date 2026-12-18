'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import localFont from 'next/font/local'
import copy from 'copy-to-clipboard'
import { useEffect, useState, type ReactNode } from 'react'
import DuelInviteQr from '@/components/duels/DuelInviteQr'
import MaskIcon from '@/components/icons/MaskIcon'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export default function DuelLobbyInvite({ code }: { code: string }) {
    const reduce = useReducedMotion()
    const [copied, setCopied] = useState<'link' | 'code' | null>(null)
    const [host, setHost] = useState('idolguessr.fun')
    const [origin, setOrigin] = useState('https://idolguessr.fun')
    const partyCode = code.toUpperCase()
    const inviteUrl = `${origin}/party/${partyCode}`
    const displayUrl = `${host}/party/${partyCode}`

    useEffect(() => {
        setHost(siteHost(window.location.host))
        setOrigin(siteOrigin(window.location.origin))
    }, [])

    useEffect(() => {
        if (!copied) return
        const timeout = window.setTimeout(() => setCopied(null), 1600)
        return () => window.clearTimeout(timeout)
    }, [copied])

    const copyInvite = () => {
        copy(inviteUrl)
        setCopied('link')
    }

    const copyCode = () => {
        copy(partyCode)
        setCopied('code')
    }

    const swap = {
        initial: reduce
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.6, rotate: -20 },
        animate: { opacity: 1, scale: 1, rotate: 0 },
        exit: reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 },
        transition: { duration: reduce ? 0.12 : 0.18 },
    }

    return (
        <div className='flex min-w-0 flex-col gap-4 md:flex-row md:gap-0'>
            <div className='min-w-0 flex-1 md:pr-6'>
                <LobbySectionLabel icon='/icons/invite.svg'>
                    Invite your friends
                </LobbySectionLabel>
                <div className='mt-2 flex h-12 min-w-0 items-center rounded-xl border border-black/10 bg-white pl-3.5 dark:border-white/10 dark:bg-zinc-950'>
                    <LinkIcon className='text-gray-400 dark:text-zinc-500' />
                    <span
                        className='min-w-0 flex-1 truncate px-2.5 text-sm font-semibold text-gray-800 select-all sm:text-base dark:text-zinc-100'
                        title={inviteUrl}
                    >
                        {displayUrl}
                    </span>
                    <button
                        type='button'
                        onClick={copyInvite}
                        title='Copy invite link'
                        aria-label={
                            copied === 'link'
                                ? 'Invite link copied'
                                : `Copy invite link for party ${partyCode}`
                        }
                        className='mr-1 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-black/10 text-gray-500 transition-colors hover:bg-gray-100 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
                    >
                        <AnimatePresence mode='popLayout' initial={false}>
                            <motion.span
                                key={copied === 'link' ? 'check' : 'copy'}
                                {...swap}
                                className={`flex ${copied === 'link' ? 'text-pink-600 dark:text-pink-500' : ''}`}
                            >
                                <MaskIcon
                                    src={
                                        copied === 'link'
                                            ? '/icons/checkmark.svg'
                                            : '/icons/copy.svg'
                                    }
                                    size={18}
                                />
                            </motion.span>
                        </AnimatePresence>
                    </button>
                </div>
            </div>
            <div className='shrink-0 md:border-l md:border-black/10 md:pl-6 dark:md:border-white/10'>
                <div className='flex h-5 items-center justify-between gap-3'>
                    <span className='text-xs font-semibold tracking-[0.14em] text-gray-400 uppercase dark:text-zinc-500'>
                        {copied === 'code' ? 'Code copied' : 'Party code'}
                    </span>
                    <DuelInviteQr inviteUrl={inviteUrl} code={partyCode} />
                </div>
                <button
                    type='button'
                    onClick={copyCode}
                    title='Copy party code'
                    aria-label={
                        copied === 'code'
                            ? 'Party code copied'
                            : `Copy party code ${partyCode}`
                    }
                    className='group mt-2 flex cursor-pointer gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-600'
                >
                    {partyCode.split('').map((char, index) => (
                        <span
                            key={`${char}-${index}`}
                            className={`${proximaNovaBold.className} flex h-12 w-10 items-center justify-center rounded-lg border border-pink-600/40 bg-white text-xl text-pink-700 transition-colors duration-150 group-hover:border-pink-600 dark:bg-zinc-950`}
                        >
                            {char}
                        </span>
                    ))}
                </button>
            </div>
        </div>
    )
}

export function LobbySectionLabel({
    icon,
    children,
}: {
    icon: string
    children: ReactNode
}) {
    return (
        <span className='flex h-5 items-center gap-2 text-xs font-bold tracking-[0.14em] text-gray-800 uppercase dark:text-zinc-100'>
            <span className='flex text-pink-600 dark:text-pink-500'>
                <MaskIcon src={icon} size={16} />
            </span>
            {children}
        </span>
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
            className={`h-4.5 w-4.5 shrink-0 ${className}`}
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
