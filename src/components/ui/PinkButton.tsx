import type { ButtonHTMLAttributes, MouseEvent } from 'react'
import Link from 'next/link'
import localFont from 'next/font/local'

const maleoTrials = localFont({
    src: '../../../public/fonts/maleotrials-black.otf',
})

const SIZES = {
    md: 'px-4 py-1',
    classic: 'px-4 py-1',
    visual: 'px-4 py-1',
} as const

type PinkButtonProps = Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onClick'
> & {
    size?: keyof typeof SIZES
    href?: string
    onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void
}

export default function PinkButton({
    size = 'md',
    className = '',
    type = 'button',
    href,
    onClick,
    children,
    ...props
}: PinkButtonProps) {
    const classes =
        `cursor-pointer rounded-full bg-pink-700 hover:translate-y-[-2px] text-xl font-bold text-white uppercase transition-all hover:bg-pink-600 disabled:cursor-not-allowed disabled:opacity-40 ${maleoTrials.className} ${SIZES[size]} ${className}`.trim()
    if (href) {
        return (
            <Link href={href} onClick={onClick} className={classes}>
                {children}
            </Link>
        )
    }
    return (
        <button type={type} onClick={onClick} className={classes} {...props}>
            {children}
        </button>
    )
}
