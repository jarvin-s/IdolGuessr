'use client'

import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { barTransition } from './navMotion'

const barClass =
    'navbar-bar relative z-[2] mx-auto box-border flex h-[50px] w-full max-w-[800px] items-center justify-between border border-gray-200 pr-[9px] pl-[15px] backdrop-blur-[18px] backdrop-saturate-[1.4] max-[360px]:pr-[6px] max-[360px]:pl-[10px] min-[600px]:h-[58px] min-[600px]:pr-[10px] min-[600px]:pl-[18px] dark:border-zinc-800'

const barStyle = {
    backgroundColor:
        'color-mix(in srgb, var(--nav-open-bg) calc(var(--nav-t) * 100%), var(--nav-closed-bg))',
    borderBottomColor:
        'color-mix(in srgb, transparent calc(var(--nav-t) * 100%), var(--nav-border))',
    borderTopLeftRadius:
        'calc(var(--nav-open-radius) * var(--nav-t) + 9999px * (1 - var(--nav-t)))',
    borderTopRightRadius:
        'calc(var(--nav-open-radius) * var(--nav-t) + 9999px * (1 - var(--nav-t)))',
    borderBottomLeftRadius: 'calc(9999px * (1 - var(--nav-t)))',
    borderBottomRightRadius: 'calc(9999px * (1 - var(--nav-t)))',
    boxShadow:
        '0 10px 15px -3px rgb(0 0 0 / calc(0.1 * (1 - var(--nav-t)))), 0 4px 6px -4px rgb(0 0 0 / calc(0.1 * (1 - var(--nav-t))))',
}

export default function NavBar({
    open,
    children,
}: {
    open: boolean
    children: ReactNode
}) {
    const reduced = useReducedMotion() === true

    return (
        <motion.nav
            className={barClass}
            style={barStyle}
            initial={false}
            animate={{ '--nav-t': open ? 1 : 0 }}
            transition={barTransition(open, reduced)}
        >
            {children}
        </motion.nav>
    )
}
