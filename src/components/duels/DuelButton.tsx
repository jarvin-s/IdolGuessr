'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import PinkButton from '@/components/ui/PinkButton'

const ghostClass =
    'inline-flex cursor-pointer items-center justify-center rounded-full border-2 border-gray-200 px-5 py-2 font-semibold text-black transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800'

export default function DuelButton({
    children,
    onClick,
    href,
    disabled = false,
    type = 'button',
    variant = 'primary',
    className = '',
}: {
    children: ReactNode
    onClick?: () => void
    href?: string
    disabled?: boolean
    type?: 'button' | 'submit'
    variant?: 'primary' | 'ghost'
    className?: string
}) {
    if (variant === 'ghost') {
        const classNames = `${ghostClass} ${className}`.trim()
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

    return (
        <PinkButton
            type={type}
            href={href}
            onClick={onClick}
            disabled={disabled}
            className={className}
        >
            {children}
        </PinkButton>
    )
}
