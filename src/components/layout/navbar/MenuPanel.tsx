'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode, RefObject } from 'react'
import ClassicIcon from '@/components/icons/ClassicIcon'
import HangulIcon from '@/components/icons/HangulIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import UnshuffledIcon from '@/components/icons/UnshuffledIcon'
import MenuFooter from './MenuFooter'
import MenuLink from './MenuLink'
import MenuSection from './MenuSection'
import ModeTile from './ModeTile'
import { menuPanelVariants, menuPartVariants } from './navMotion'
import type { GameId, NavGameMode } from './navRoutes'

type ModeConfig = {
    id: GameId
    title: string
    subtitle: string
    badge?: string
    badgeTone?: 'pink' | 'amber'
    featured?: boolean
    icon: ReactNode
    className?: string
    href?: string
}

const modes: ModeConfig[] = [
    {
        id: 'classic',
        title: 'Classic',
        subtitle: 'Guess from clues',
        badge: 'Most played',
        featured: true,
        icon: <ClassicIcon />,
        className: 'min-[768px]:row-span-2',
    },
    {
        id: 'visual',
        title: 'Visual',
        subtitle: 'Pixelated images',
        icon: <MaskIcon src='/icons/image.svg' />,
    },
    {
        id: 'unshuffled',
        title: 'Unshuffled',
        subtitle: 'Scrambled song puzzle',
        icon: <UnshuffledIcon />,
    },
    {
        id: 'hangul',
        title: 'Hangul',
        subtitle: 'Names in Korean',
        icon: <HangulIcon />,
        href: '/hangul',
    },
    {
        id: 'multiplayer',
        title: 'Multiplayer',
        subtitle: 'Play with friends',
        badge: 'Beta',
        badgeTone: 'amber',
        icon: <MaskIcon src='/icons/people.svg' />,
    },
]

type MenuItem = {
    label: string
    href?: string
    badge?: number
    onSelect?: () => void
}

export default function MenuPanel({
    open,
    active,
    gameMode,
    feedbackUnread,
    canScroll,
    panelRef,
    scrollRef,
    onExitComplete,
    onOpenPicker,
    onGo,
    closeMenu,
    onShowHelp,
    onShowFeedback,
    onShowHistory,
    onShowStats,
    onOpenSettings,
    onOpenFeedback,
}: {
    open: boolean
    active: GameId | null
    gameMode: NavGameMode
    feedbackUnread: number
    canScroll: boolean
    panelRef: RefObject<HTMLDivElement | null>
    scrollRef: RefObject<HTMLDivElement | null>
    onExitComplete: () => void
    onOpenPicker: (id: GameId) => void
    onGo: (href: string) => void
    closeMenu: (after?: () => void) => void
    onShowHelp?: () => void
    onShowFeedback?: () => void
    onShowHistory?: () => void
    onShowStats?: () => void
    onOpenSettings: () => void
    onOpenFeedback: () => void
}) {
    const reduced = useReducedMotion() === true
    const primary = modes.slice(0, 3)
    const secondary = modes.slice(3)

    const more: MenuItem[] = [
        { label: 'Leaderboard', href: '/leaderboard' },
        { label: 'Profile', href: '/profile' },
        {
            label: 'Stats',
            onSelect: () =>
                onShowStats ? closeMenu(onShowStats) : onGo('/profile'),
        },
    ]
    if (onShowHistory && gameMode === 'daily') {
        more.push({
            label: 'Past idols',
            onSelect: () => closeMenu(onShowHistory),
        })
    }

    const help: MenuItem[] = []
    if (onShowHelp) {
        help.push({
            label: 'How to play',
            onSelect: () => closeMenu(onShowHelp),
        })
    }
    help.push(
        { label: 'Settings', onSelect: () => closeMenu(onOpenSettings) },
        {
            label: 'Feedback',
            badge: feedbackUnread,
            onSelect: () =>
                closeMenu(() => {
                    if (onShowFeedback) onShowFeedback()
                    else onOpenFeedback()
                }),
        },
        { label: 'Changelog', href: '/changelog' }
    )

    const openMode = (mode: ModeConfig) => {
        if (mode.href) onGo(mode.href)
        else onOpenPicker(mode.id)
    }

    return (
        <AnimatePresence onExitComplete={onExitComplete}>
            {open ? (
                <motion.div
                    key='slide-menu'
                    ref={panelRef}
                    id='slide-menu'
                    role='dialog'
                    aria-modal='true'
                    aria-label='Menu'
                    tabIndex={-1}
                    onClick={(event) => event.stopPropagation()}
                    variants={menuPanelVariants(reduced)}
                    initial='closed'
                    animate='open'
                    exit='closed'
                    className='slide-menu absolute top-full right-0 left-0 z-[1] box-border flex flex-col rounded-b-[24px] border border-t-0 border-gray-200 bg-gray-100 shadow-xl backdrop-blur-[18px] backdrop-saturate-[1.4] focus:outline-none min-[600px]:rounded-b-[28px] dark:border-zinc-800 dark:bg-zinc-900'
                >
                    <div
                        ref={scrollRef}
                        className='slide-menu-scroll flex flex-col rounded-b-[24px] min-[600px]:rounded-b-[28px]'
                    >
                        <motion.div variants={menuPartVariants(reduced)}>
                            <div className='box-border flex w-full flex-col px-4 pt-4 pb-5'>
                                <div className='grid grid-cols-1 gap-[10px] min-[768px]:grid-cols-[1.5fr_1fr] min-[768px]:gap-3'>
                                    {primary.map((mode) => (
                                        <ModeTile
                                            key={mode.id}
                                            title={mode.title}
                                            subtitle={mode.subtitle}
                                            badge={mode.badge}
                                            badgeTone={mode.badgeTone}
                                            featured={mode.featured}
                                            active={active === mode.id}
                                            icon={mode.icon}
                                            className={mode.className}
                                            onClick={() => openMode(mode)}
                                        />
                                    ))}
                                </div>
                                <div className='mt-[10px] grid gap-[10px] min-[768px]:grid-cols-[1.5fr_1fr]'>
                                    {secondary.map((mode) => (
                                        <ModeTile
                                            key={mode.id}
                                            title={mode.title}
                                            subtitle={mode.subtitle}
                                            badge={mode.badge}
                                            badgeTone={mode.badgeTone}
                                            featured={mode.featured}
                                            active={active === mode.id}
                                            icon={mode.icon}
                                            className={mode.className}
                                            onClick={() => openMode(mode)}
                                        />
                                    ))}
                                </div>
                                <MenuLinks
                                    title='More'
                                    items={more}
                                    closeMenu={closeMenu}
                                />
                                <MenuLinks
                                    title='Help'
                                    tone='muted'
                                    items={help}
                                    closeMenu={closeMenu}
                                />
                            </div>
                        </motion.div>
                        <MenuFooter
                            reduced={reduced}
                            onClose={() => closeMenu()}
                        />
                        <motion.div
                            aria-hidden
                            className='pointer-events-none sticky bottom-0 z-[2] -mt-12 h-12 rounded-b-[24px] bg-gradient-to-b from-transparent to-gray-100 min-[600px]:rounded-b-[28px] dark:to-zinc-900'
                            initial={false}
                            animate={{ opacity: canScroll ? 1 : 0 }}
                            transition={{
                                duration: reduced ? 0 : 0.2,
                                ease: [0.25, 0.1, 0.25, 1],
                            }}
                        />
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}

function MenuLinks({
    title,
    tone,
    items,
    closeMenu,
}: {
    title: string
    tone?: 'plain' | 'muted'
    items: MenuItem[]
    closeMenu: (after?: () => void) => void
}) {
    return (
        <MenuSection title={title} tone={tone}>
            {items.map((item) => (
                <MenuLink
                    key={item.label}
                    label={item.label}
                    href={item.href}
                    badge={item.badge}
                    onSelect={item.onSelect ?? (() => closeMenu())}
                />
            ))}
        </MenuSection>
    )
}
