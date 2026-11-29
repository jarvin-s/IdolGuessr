import Link from 'next/link'

const links = [
    { href: '/privacy-policy', label: 'Privacy' },
    { href: '/terms-and-conditions', label: 'Terms' },
    { href: 'mailto:idolguessr@gmail.com', label: 'Contact', external: true },
    { href: '/faq', label: 'FAQ' },
] as const

export default function SiteFooter({
    className = '',
}: {
    className?: string
}) {
    return (
        <footer
            className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-gray-500 dark:text-zinc-500 ${className}`}
        >
            {links.map((link) =>
                'external' in link && link.external ? (
                    <a
                        key={link.href}
                        href={link.href}
                        className='transition-colors hover:text-gray-800 dark:hover:text-zinc-300'
                    >
                        {link.label}
                    </a>
                ) : (
                    <Link
                        key={link.href}
                        href={link.href}
                        className='transition-colors hover:text-gray-800 dark:hover:text-zinc-300'
                    >
                        {link.label}
                    </Link>
                )
            )}
        </footer>
    )
}
