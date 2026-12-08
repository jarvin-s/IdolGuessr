'use client'

import { motion } from 'motion/react'
import { legalLinks } from './navRoutes'
import NavLink, { footerLinkClass } from './NavLink'
import { menuPartVariants } from './navMotion'

export default function MenuFooter({
    reduced,
    onClose,
}: {
    reduced: boolean
    onClose: () => void
}) {
    return (
        <motion.footer
            variants={menuPartVariants(reduced)}
            className='mt-auto border-t border-gray-200 p-4 dark:border-zinc-700'
        >
            <div className='flex flex-wrap items-center gap-x-2 gap-y-2'>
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
        </motion.footer>
    )
}
