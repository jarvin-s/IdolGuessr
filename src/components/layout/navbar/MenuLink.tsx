import NavButton from './NavButton'
import NavLink from './NavLink'

export default function MenuLink({
    label,
    href,
    badge,
    onSelect,
}: {
    label: string
    href?: string
    badge?: number
    onSelect: () => void
}) {
    const className =
        'flex w-full items-center gap-2 px-3 py-2.5 text-left text-[15px] font-semibold text-black transition-colors hover:bg-black/5 hover:text-pink-600 dark:text-zinc-100 dark:hover:bg-white/5 dark:hover:text-pink-600'
    const content = (
        <>
            <span>{label}</span>
            {badge ? (
                <span className='inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-600 px-1 text-[10px] leading-none font-bold text-white'>
                    {badge}
                </span>
            ) : null}
        </>
    )

    if (href) {
        return (
            <NavLink href={href} onClick={onSelect} className={className}>
                {content}
            </NavLink>
        )
    }

    return (
        <NavButton onClick={onSelect} className={className}>
            {content}
        </NavButton>
    )
}
