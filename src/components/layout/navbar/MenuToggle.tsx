'use client'

import { motion, useReducedMotion } from 'motion/react'
import type { RefObject } from 'react'
import NavButton from './NavButton'
import { easeIcon, easeCss } from './navMotion'

export default function MenuToggle({
    open,
    unread,
    onClick,
    buttonRef,
}: {
    open: boolean
    unread: number
    onClick: () => void
    buttonRef: RefObject<HTMLButtonElement | null>
}) {
    const reduced = useReducedMotion() === true
    const iconTransition = {
        opacity: { duration: reduced ? 0 : 0.16, ease: easeCss },
        rotate: { duration: reduced ? 0 : 0.24, ease: easeIcon },
        scale: { duration: reduced ? 0 : 0.24, ease: easeIcon },
    }

    return (
        <NavButton
            ref={buttonRef}
            aria-expanded={open}
            aria-controls={open ? 'slide-menu' : undefined}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={onClick}
            className='relative flex size-[37px] shrink-0 items-center justify-center rounded-full text-black transition-colors duration-[160ms] hover:bg-gray-200 max-[360px]:size-[34px] min-[600px]:size-[43px] dark:text-zinc-100 dark:hover:bg-zinc-700'
        >
            <span className='relative block size-[18px] min-[600px]:size-[20px]'>
                <motion.span
                    aria-hidden
                    className='absolute inset-0 flex items-center justify-center'
                    initial={false}
                    animate={
                        open
                            ? { opacity: 0, rotate: 90, scale: 0.6 }
                            : { opacity: 1, rotate: 0, scale: 1 }
                    }
                    transition={iconTransition}
                >
                    <svg
                        viewBox='-3 -4.5 34 34'
                        className='size-full'
                        fill='currentColor'
                        focusable='false'
                    >
                        <rect x='0' y='0' width='27.9' height='4.4' rx='2.2' />
                        <rect
                            x='0'
                            y='10.3'
                            width='27.9'
                            height='4.4'
                            rx='2.2'
                        />
                        <rect
                            x='0'
                            y='20.6'
                            width='27.9'
                            height='4.4'
                            rx='2.2'
                        />
                    </svg>
                </motion.span>
                <motion.span
                    aria-hidden
                    className='absolute inset-0 flex items-center justify-center'
                    initial={false}
                    animate={
                        open
                            ? { opacity: 1, rotate: 0, scale: 1 }
                            : { opacity: 0, rotate: -90, scale: 0.6 }
                    }
                    transition={iconTransition}
                >
                    <svg
                        viewBox='0 0 20 20'
                        className='size-full'
                        fill='none'
                        focusable='false'
                    >
                        <path
                            d='M2 2 L18 18 M18 2 L2 18'
                            stroke='currentColor'
                            strokeWidth='2.4'
                            strokeLinecap='round'
                        />
                    </svg>
                </motion.span>
            </span>
            {unread > 0 ? (
                <span
                    aria-hidden
                    className='absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-pink-600 ring-2 ring-white dark:ring-zinc-950'
                />
            ) : null}
        </NavButton>
    )
}
