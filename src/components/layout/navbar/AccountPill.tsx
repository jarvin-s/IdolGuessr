'use client'

import Image from 'next/image'
import { motion, useReducedMotion } from 'motion/react'
import NavButton from './NavButton'
import { easeCss, easeGrow } from './navMotion'

export default function AccountPill({
    open,
    label,
    avatarUrl,
    onClick,
}: {
    open: boolean
    label: string
    avatarUrl?: string | null
    onClick: () => void
}) {
    const reduced = useReducedMotion() === true

    return (
        <NavButton
            onClick={onClick}
            className='inline-flex h-[33px] items-center rounded-full bg-gray-100 text-black hover:bg-gray-200 min-[600px]:h-[38px] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
            aria-label={label}
        >
            <motion.span
                className='grid size-[33px] shrink-0 place-items-center min-[600px]:size-[38px]'
                initial={false}
                animate={{ scale: open ? 0.88 : 1 }}
                transition={{
                    duration: reduced ? 0 : 0.3,
                    ease: easeGrow,
                }}
            >
                {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={avatarUrl}
                        alt=''
                        className='size-[27px] rounded-full object-cover min-[600px]:size-[32px]'
                    />
                ) : (
                    <Image
                        src='/icons/person.svg'
                        alt=''
                        width={18}
                        height={18}
                        className='size-[18px] dark:invert'
                    />
                )}
            </motion.span>
            <motion.span
                className='grid'
                initial={false}
                animate={{ gridTemplateColumns: open ? '1fr' : '0fr' }}
                transition={{
                    duration: reduced ? 0 : open ? 0.44 : 0.34,
                    delay: reduced ? 0 : open ? 0.03 : 0.06,
                    ease: easeGrow,
                }}
            >
                <span className='min-w-0 overflow-hidden'>
                    <motion.span
                        className='block max-w-[8.5rem] truncate pr-3 pl-0.5 text-sm font-semibold whitespace-nowrap'
                        initial={false}
                        animate={{
                            opacity: open ? 1 : 0,
                            x: open ? 0 : 10,
                        }}
                        transition={{
                            opacity: {
                                duration: reduced ? 0 : 0.26,
                                delay: reduced ? 0 : open ? 0.16 : 0,
                                ease: easeCss,
                            },
                            x: {
                                duration: reduced ? 0 : 0.4,
                                delay: reduced ? 0 : open ? 0.12 : 0,
                                ease: easeGrow,
                            },
                        }}
                    >
                        {label}
                    </motion.span>
                </span>
            </motion.span>
        </NavButton>
    )
}
