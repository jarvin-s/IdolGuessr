import type { Transition } from 'motion/react'

export const easeCss = [0.25, 0.1, 0.25, 1] as const
export const easeReveal = [0.215, 0.61, 0.355, 1] as const
export const easeHide = [0.55, 0.055, 0.675, 0.19] as const
export const easeGrow = [0.32, 0.72, 0, 1] as const
export const easeIcon = [0.2, 0.8, 0.2, 1] as const

export function menuPartVariants(reduced: boolean) {
    return {
        closed: {
            opacity: 0,
            y: -6,
            transition: { duration: reduced ? 0 : 0.11, ease: easeReveal },
        },
        open: {
            opacity: 1,
            y: 0,
            transition: {
                duration: reduced ? 0 : 0.22,
                delay: reduced ? 0 : 0.07,
                ease: easeReveal,
            },
        },
    }
}

export function menuPanelVariants(reduced: boolean) {
    return {
        closed: {
            clipPath: 'inset(0 -60px 100% -60px)',
            transition: { duration: reduced ? 0 : 0.18, ease: easeHide },
        },
        open: {
            clipPath: 'inset(0 -60px -80px -60px)',
            transition: { duration: reduced ? 0 : 0.26, ease: easeReveal },
        },
    }
}

export function barTransition(open: boolean, reduced: boolean): Transition {
    if (reduced) return { duration: 0 }
    if (open) return { duration: 0.16, ease: easeCss }
    return { duration: 0.2, delay: 0.12, ease: easeCss }
}
