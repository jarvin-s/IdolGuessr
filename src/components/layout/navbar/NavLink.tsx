import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { navButtonClass } from './NavButton'

export const footerLinkClass =
    'text-[12.5px] font-semibold text-gray-500 underline underline-offset-[3px] hover:text-black dark:text-zinc-400 dark:hover:text-zinc-100'

type NavLinkProps = {
    href: string
    className?: string
    children: ReactNode
} & Omit<ComponentProps<'a'>, 'href' | 'className' | 'children'>

export default function NavLink({
    href,
    className = '',
    children,
    ...props
}: NavLinkProps) {
    const classes = `${navButtonClass} ${className}`
    if (
        href.startsWith('mailto:') ||
        href.startsWith('http://') ||
        href.startsWith('https://')
    ) {
        return (
            <a href={href} className={classes} {...props}>
                {children}
            </a>
        )
    }

    return (
        <Link href={href} className={classes} {...props}>
            {children}
        </Link>
    )
}
