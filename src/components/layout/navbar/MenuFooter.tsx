'use client'

import { motion } from 'motion/react'
import { useTheme } from '@/components/theme/ThemeProvider'
import { ThemeOptionIcon } from '@/components/theme/ThemeToggle'
import { legalLinks, nextTheme, themeChoices } from './navRoutes'
import NavLink, { footerLinkClass } from './NavLink'
import { menuPartVariants } from './navMotion'

export default function MenuFooter({
    reduced,
    onClose,
}: {
    reduced: boolean
    onClose: () => void
}) {
    const { theme, setTheme } = useTheme()
    const current =
        themeChoices.find((choice) => choice.id === theme) ?? themeChoices[2]
    const upcoming = themeChoices.find(
        (choice) => choice.id === nextTheme(theme)
    )

    return (
        <motion.footer
            variants={menuPartVariants(reduced)}
            className='mt-auto border-t border-gray-200 p-4 dark:border-zinc-700'
        >
            <div className='flex items-center justify-between gap-3'>
                <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-2'>
                    {legalLinks.map((link, index) => (
                        <span
                            key={link.href}
                            className='inline-flex items-center gap-2'
                        >
                            {index > 0 ? (
                                <span
                                    aria-hidden
                                    className='text-gray-400 dark:text-zinc-600'
                                >
                                    ·
                                </span>
                            ) : null}
                            <NavLink
                                href={link.href}
                                onClick={onClose}
                                className={footerLinkClass}
                            >
                                {link.label}
                            </NavLink>
                        </span>
                    ))}
                </div>
                <button
                    type='button'
                    onClick={() => setTheme(nextTheme(theme))}
                    className='flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full p-2 text-black transition-colors hover:bg-pink-600 hover:text-white dark:text-white'
                    aria-label={`Theme ${current.label}. Switch to ${upcoming?.label ?? 'Light'}`}
                >
                    <ThemeOptionIcon id={current.id} />
                </button>
            </div>
        </motion.footer>
    )
}
