'use client'

import Link from 'next/link'

const base =
    'inline-flex cursor-pointer items-center justify-center rounded-full px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const variants = {
    primary: 'bg-pink-600 text-white hover:bg-pink-700',
    ghost: 'border-2 border-gray-200 text-black hover:bg-gray-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800',
}

export default function DuelButton({
    children,
    onClick,
    href,
    disabled = false,
    type = 'button',
    variant = 'primary',
    className = '',
}: {
    children: React.ReactNode
    onClick?: () => void
    href?: string
    disabled?: boolean
    type?: 'button' | 'submit'
    variant?: 'primary' | 'ghost'
    className?: string
}) {
    const classNames = `${base} ${variants[variant]} ${className}`
    if (href) {
        return (
            <Link href={href} className={classNames} onClick={onClick}>
                {children}
            </Link>
        )
    }
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={classNames}
        >
            {children}
        </button>
    )
}
