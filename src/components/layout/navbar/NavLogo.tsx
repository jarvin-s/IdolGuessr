'use client'

import Image from 'next/image'
import localFont from 'next/font/local'
import NavButton from './NavButton'
import NavLink from './NavLink'

const proximaNovaBold = localFont({
    src: '../../../../public/fonts/proximanova_bold.otf',
})

const logoClass =
    '-mt-1 flex min-w-0 items-center gap-2 rounded-md text-black dark:text-zinc-100'

export default function NavLogo({
    onClick,
    onNavigate,
}: {
    onClick?: () => void
    onNavigate: () => void
}) {
    const content = (
        <>
            <Image
                src='/icons/icon.svg'
                alt=''
                width={29}
                height={29}
                className='h-[25px] w-[25px] shrink-0 min-[600px]:h-[29px] min-[600px]:w-[29px] dark:invert'
            />
            <span
                className={`${proximaNovaBold.className} truncate text-[15px] tracking-tight min-[600px]:text-[17px]`}
            >
                IdolGuessr
            </span>
        </>
    )

    if (onClick) {
        return (
            <NavButton
                onClick={onClick}
                className={logoClass}
                aria-label='IdolGuessr home'
            >
                {content}
            </NavButton>
        )
    }

    return (
        <NavLink
            href='/'
            onClick={onNavigate}
            className={logoClass}
            aria-label='IdolGuessr home'
        >
            {content}
        </NavLink>
    )
}
