'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'motion/react'
import localFont from 'next/font/local'
import ClassicModeModal from '@/components/classic/ClassicModeModal'
import FeedbackModal from '@/components/modals/FeedbackModal'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import SettingsModal from '@/components/modals/SettingsModal'
import VisualModeModal from '@/components/modals/VisualModeModal'
import UnshuffledModeModal from '@/components/unshuffled/UnshuffledModeModal'
import type { ClassicMode } from '@/lib/classic'
import type { UnshuffledMode } from '@/lib/unshuffled'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export type NavGameMode = 'daily' | 'unlimited' | 'hangul' | 'classic' | 'duels'

type GameId = 'classic' | 'visual' | 'unshuffled' | 'hangul' | 'multiplayer'

export const menuSurface = 'bg-gray-200 dark:bg-zinc-900'

export interface MenuAnchor {
    top: number
    left: number
    width: number
}

interface NavMenuProps {
    open: boolean
    anchor: MenuAnchor
    onClose: () => void
    onLogoClick?: () => void
    onShowAccount?: () => void
    onShowHelp?: () => void
    onShowFeedback?: () => void
    onShowHistory?: () => void
    gameMode: NavGameMode
    feedbackUnread: number
}

const legalLinks = [
    { href: '/privacy-policy', label: 'Privacy' },
    { href: '/terms-and-conditions', label: 'Terms' },
    { href: 'mailto:idolguessr@gmail.com', label: 'Contact', external: true },
    { href: '/faq', label: 'FAQ' },
] as const

export function BrandMark({
    onClick,
    className = '',
    tone = 'theme',
}: {
    onClick?: () => void
    className?: string
    tone?: 'theme' | 'onDark' | 'ink'
}) {
    const content = (
        <>
            <Image
                src='/icons/icon.svg'
                alt=''
                width={28}
                height={28}
                className={`h-7 w-7 shrink-0 ${
                    tone === 'onDark'
                        ? 'invert'
                        : tone === 'ink'
                          ? ''
                          : 'dark:invert'
                }`}
            />
            <span
                className={`${proximaNovaBold.className} truncate text-base tracking-tight sm:text-lg ${
                    tone === 'onDark'
                        ? 'text-white'
                        : tone === 'ink'
                          ? 'text-zinc-900'
                          : ''
                }`}
            >
                IdolGuessr
            </span>
        </>
    )

    if (!onClick) {
        return (
            <div className={`flex min-w-0 items-center gap-2 ${className}`}>
                {content}
            </div>
        )
    }

    return (
        <button
            type='button'
            onClick={onClick}
            className={`flex min-w-0 cursor-pointer items-center gap-2 ${className}`}
            aria-label='IdolGuessr home'
        >
            {content}
        </button>
    )
}

export function AccountButton({ onClick }: { onClick: () => void }) {
    return (
        <button
            type='button'
            onClick={onClick}
            className='flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-pink-600 transition-colors hover:bg-pink-700'
            aria-label='Account'
        >
            <Image
                src='/icons/person.svg'
                alt=''
                width={22}
                height={22}
                className='invert'
            />
        </button>
    )
}

export default function NavMenu({
    open,
    anchor,
    onClose,
    onShowHelp,
    onShowFeedback,
    onShowHistory,
    gameMode,
    feedbackUnread,
}: NavMenuProps) {
    const router = useRouter()
    const pathname = usePathname()
    const reduce = useReducedMotion()
    const onCloseRef = useRef(onClose)
    const panelRef = useRef<HTMLDivElement>(null)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [feedbackOpen, setFeedbackOpen] = useState(false)
    const [classicOpen, setClassicOpen] = useState(false)
    const [visualOpen, setVisualOpen] = useState(false)
    const [unshuffledOpen, setUnshuffledOpen] = useState(false)
    const [multiplayerOpen, setMultiplayerOpen] = useState(false)

    onCloseRef.current = onClose

    useEffect(() => {
        if (!open) return
        panelRef.current?.focus()
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCloseRef.current()
        }
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener('keydown', onKey)
        }
    }, [open])

    const closePickers = () => {
        setClassicOpen(false)
        setVisualOpen(false)
        setUnshuffledOpen(false)
        setMultiplayerOpen(false)
    }

    const go = (href: string) => {
        closePickers()
        onClose()
        if (pathname !== href) router.push(href, { scroll: false })
    }

    const launch = (action: () => void) => {
        onClose()
        action()
    }

    const active = gameFromPath(pathname)

    const utility: UtilityItem[] = [
        {
            key: 'settings',
            label: 'Settings',
            icon: <SettingsIcon />,
            onClick: () => launch(() => setSettingsOpen(true)),
        },
    ]
    if (onShowHelp) {
        utility.push({
            key: 'help',
            label: 'How to play',
            icon: <QuestionIcon />,
            onClick: () => launch(onShowHelp),
        })
    }
    utility.push({
        key: 'feedback',
        label: 'Feedback',
        icon: <FeedbackIcon />,
        badge: feedbackUnread,
        onClick: () =>
            launch(() => {
                if (onShowFeedback) onShowFeedback()
                else setFeedbackOpen(true)
            }),
    })
    if (onShowHistory && gameMode === 'daily') {
        utility.push({
            key: 'history',
            label: 'Past idols',
            icon: <HistoryIcon />,
            onClick: () => launch(onShowHistory),
        })
    }
    utility.push({
        key: 'changelog',
        label: 'Changelog',
        icon: <ChangelogIcon />,
        href: '/changelog',
    })

    const openGame = (id: GameId) => {
        if (id === 'hangul') {
            go('/hangul')
            return
        }
        if (id === 'classic') setClassicOpen(true)
        if (id === 'visual') setVisualOpen(true)
        if (id === 'unshuffled') setUnshuffledOpen(true)
        if (id === 'multiplayer') setMultiplayerOpen(true)
    }

    return (
        <>
            {open ? (
                <>
                <div
                    className='fixed inset-x-0 bottom-0 z-[650] overflow-hidden'
                    style={{ top: anchor.top }}
                >
                    <motion.button
                        type='button'
                        aria-label='Close menu'
                        className='absolute inset-0 cursor-pointer bg-zinc-300/70 dark:bg-black/55'
                        onClick={onClose}
                        initial={reduce ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                    />
                    <motion.div
                        ref={panelRef}
                        role='dialog'
                        aria-modal='true'
                        aria-label='Menu'
                        tabIndex={-1}
                        className={`absolute inset-0 overflow-y-auto overscroll-contain border-x border-b-0 border-t-0 border-pink-600 shadow-2xl outline-none ${menuSurface}`}
                        style={{ left: anchor.left, width: anchor.width }}
                        initial={reduce ? false : { y: '-100%' }}
                        animate={{ y: 0 }}
                        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <div className='flex min-h-full flex-col px-3 pt-3'>
                        <nav
                            aria-label='Games'
                            className='flex shrink-0 flex-col gap-3'
                        >
                            {games.map((game, index) => (
                                <motion.button
                                    key={game.id}
                                    type='button'
                                    onClick={() => openGame(game.id)}
                                    aria-current={
                                        active === game.id ? 'page' : undefined
                                    }
                                    initial={
                                        reduce ? false : { opacity: 0, y: 10 }
                                    }
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.2,
                                        delay: reduce ? 0 : index * 0.04,
                                    }}
                                    className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border bg-gradient-to-r from-pink-600 via-pink-500 to-rose-400 px-4 py-3.5 text-left text-white shadow-sm transition-transform active:scale-[0.99] ${
                                        active === game.id
                                            ? 'border-white'
                                            : 'border-pink-200'
                                    }`}
                                >
                                    <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20'>
                                        {game.icon}
                                    </span>
                                    <span className='min-w-0 flex-1'>
                                        <span className='flex items-center gap-2'>
                                            <span className='text-base leading-tight font-bold'>
                                                {game.title}
                                            </span>
                                            {game.badge ? (
                                                <span className='rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide uppercase'>
                                                    {game.badge}
                                                </span>
                                            ) : null}
                                        </span>
                                        <span className='mt-0.5 block text-sm text-white/85'>
                                            {game.subtitle}
                                        </span>
                                    </span>
                                    <SelectCircle active={active === game.id} />
                                </motion.button>
                            ))}
                        </nav>

                        <footer className='mt-auto pt-16 pb-[max(1.5rem,env(safe-area-inset-bottom))]'>
                            <LinkRow items={utility} onNavigate={onClose} />
                            <div className='mt-4 flex items-center gap-4 text-gray-500 dark:text-zinc-400'>
                                <SocialLink
                                    href='https://youtube.com/@idolguessr'
                                    label='YouTube'
                                >
                                    <YouTubeIcon />
                                </SocialLink>
                                <SocialLink
                                    href='https://instagram.com/idolguessr.fun'
                                    label='Instagram'
                                >
                                    <InstagramIcon />
                                </SocialLink>
                                <SocialLink
                                    href='https://tiktok.com/@idolguessr'
                                    label='TikTok'
                                >
                                    <TikTokIcon />
                                </SocialLink>
                                <SocialLink
                                    href='https://x.com/idolguessr'
                                    label='X'
                                >
                                    <XIcon />
                                </SocialLink>
                            </div>
                            <div className='mt-4'>
                                <LinkRow
                                    items={legalLinks.map((link) => ({
                                        key: link.href,
                                        label: link.label,
                                        href: link.href,
                                        external:
                                            'external' in link && link.external,
                                    }))}
                                    onNavigate={onClose}
                                    muted
                                />
                            </div>
                        </footer>
                        </div>
                    </motion.div>
                </div>
                <div className='relative z-[660]'>
                <VisualModeModal
                        open={visualOpen}
                        onClose={() => setVisualOpen(false)}
                        onDaily={() => go('/')}
                        onInfinite={() => go('/infinite')}
                        onChallenge={() => go('/challenge')}
                    />
                    <UnshuffledModeModal
                        open={unshuffledOpen}
                        active={unshuffledMode(pathname)}
                        onClose={() => setUnshuffledOpen(false)}
                        onDaily={() => go('/unshuffled')}
                        onUnlimited={() => go('/unshuffled/infinite')}
                    />
                    <ClassicModeModal
                        open={classicOpen}
                        active={classicMode(pathname)}
                        onClose={() => setClassicOpen(false)}
                        onDaily={() => go('/classic')}
                        onUnlimited={() => go('/classic/infinite')}
                    />
                    <MultiplayerModeModal
                        open={multiplayerOpen}
                        onClose={() => setMultiplayerOpen(false)}
                        onDuels={() => go('/duels')}
                        onParty={() => go('/party')}
                    />
                </div>
                </>
            ) : null}

            <SettingsModal
                isOpen={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                gameMode={gameMode}
            />
            {onShowFeedback ? null : (
                <FeedbackModal
                    isOpen={feedbackOpen}
                    onClose={() => setFeedbackOpen(false)}
                    onBack={() => setFeedbackOpen(false)}
                />
            )}
        </>
    )
}

function gameFromPath(pathname: string): GameId | null {
    if (pathname.startsWith('/classic')) return 'classic'
    if (pathname.startsWith('/unshuffled')) return 'unshuffled'
    if (pathname.startsWith('/hangul')) return 'hangul'
    if (
        pathname.startsWith('/duels') ||
        pathname.startsWith('/party') ||
        pathname.startsWith('/join')
    ) {
        return 'multiplayer'
    }
    if (
        pathname === '/' ||
        pathname.startsWith('/infinite') ||
        pathname.startsWith('/challenge')
    ) {
        return 'visual'
    }
    return null
}

function classicMode(pathname: string): ClassicMode | undefined {
    if (pathname.startsWith('/classic/infinite')) return 'infinite'
    if (pathname === '/classic') return 'daily'
    return undefined
}

function unshuffledMode(pathname: string): UnshuffledMode | undefined {
    if (pathname.startsWith('/unshuffled/infinite')) return 'infinite'
    if (pathname === '/unshuffled') return 'daily'
    return undefined
}

interface UtilityItem {
    key: string
    label: string
    icon?: React.ReactNode
    badge?: number
    onClick?: () => void
    href?: string
    external?: boolean
}

function LinkRow({
    items,
    onNavigate,
    muted = false,
}: {
    items: UtilityItem[]
    onNavigate: () => void
    muted?: boolean
}) {
    return (
        <div
            className={`flex flex-wrap items-center gap-x-2 gap-y-2 text-sm font-semibold ${
                muted
                    ? 'text-gray-500 dark:text-zinc-500'
                    : 'text-black dark:text-zinc-100'
            }`}
        >
            {items.map((item, index) => (
                <span key={item.key} className='inline-flex items-center gap-2'>
                    {index > 0 && !item.icon ? (
                        <span aria-hidden className='text-gray-400 dark:text-zinc-600'>
                            ·
                        </span>
                    ) : null}
                    {item.href ? (
                        item.external ? (
                            <a
                                href={item.href}
                                className='inline-flex items-center gap-1.5 underline decoration-gray-400 underline-offset-2 hover:decoration-current'
                                onClick={onNavigate}
                            >
                                {item.icon}
                                {item.label}
                            </a>
                        ) : (
                            <Link
                                href={item.href}
                                className='inline-flex items-center gap-1.5 underline decoration-gray-400 underline-offset-2 hover:decoration-current'
                                onClick={onNavigate}
                            >
                                {item.icon}
                                {item.label}
                            </Link>
                        )
                    ) : (
                        <button
                            type='button'
                            onClick={item.onClick}
                            className='inline-flex cursor-pointer items-center gap-1.5'
                        >
                            {item.icon}
                            <span className='underline decoration-gray-400 underline-offset-2 hover:decoration-current'>
                                {item.label}
                            </span>
                            {item.badge ? (
                                <span className='inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-500 px-1 text-[10px] leading-none font-bold text-white'>
                                    {item.badge}
                                </span>
                            ) : null}
                        </button>
                    )}
                </span>
            ))}
        </div>
    )
}

function SocialLink({
    href,
    label,
    children,
}: {
    href: string
    label: string
    children: React.ReactNode
}) {
    return (
        <a
            href={href}
            target='_blank'
            rel='noopener noreferrer'
            aria-label={label}
            className='transition-opacity hover:opacity-70'
        >
            {children}
        </a>
    )
}

function SelectCircle({ active }: { active: boolean }) {
    return (
        <span
            aria-hidden
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-white ${
                active ? 'bg-white' : ''
            }`}
        >
            {active ? (
                <span className='h-2.5 w-2.5 rounded-full bg-black/80' />
            ) : null}
        </span>
    )
}

const games: {
    id: GameId
    title: string
    subtitle: string
    badge?: string
    icon: React.ReactNode
}[] = [
    {
        id: 'classic',
        title: 'Classic',
        subtitle: 'Guess from clues',
        badge: 'Most played',
        icon: <ClassicIcon />,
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
    },
    {
        id: 'multiplayer',
        title: 'Multiplayer',
        subtitle: 'Play with friends',
        badge: 'Beta',
        icon: <MaskIcon src='/icons/people.svg' />,
    },
]

function OptionIcon({ children }: { children: React.ReactNode }) {
    return (
        <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200'>
            {children}
        </span>
    )
}

function SettingsIcon() {
    return (
        <OptionIcon>
            <span
                aria-hidden
                className='inline-block h-4 w-4 bg-current mask-contain mask-center mask-no-repeat'
                style={{
                    maskImage: 'url(/icons/settings.svg)',
                    WebkitMaskImage: 'url(/icons/settings.svg)',
                }}
            />
        </OptionIcon>
    )
}

function QuestionIcon() {
    return (
        <OptionIcon>
            <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' aria-hidden>
                <circle cx='12' cy='12' r='9' stroke='currentColor' strokeWidth='2' />
                <path
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    d='M9.5 9a2.5 2.5 0 1 1 3.2 2.4c-.7.3-1.2.9-1.2 1.6V14'
                />
                <circle cx='12' cy='17' r='0.8' fill='currentColor' />
            </svg>
        </OptionIcon>
    )
}

function FeedbackIcon() {
    return (
        <OptionIcon>
            <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' aria-hidden>
                <path
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    d='M8 10h8M8 14h5M6 19l-2 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6z'
                />
            </svg>
        </OptionIcon>
    )
}

function HistoryIcon() {
    return (
        <OptionIcon>
            <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' aria-hidden>
                <path
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    d='M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v5l3 2'
                />
            </svg>
        </OptionIcon>
    )
}

function ChangelogIcon() {
    return (
        <OptionIcon>
            <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' aria-hidden>
                <path
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    d='M8 7h8M8 12h8M8 17h5'
                />
                <rect
                    x='4'
                    y='3'
                    width='16'
                    height='18'
                    rx='2'
                    stroke='currentColor'
                    strokeWidth='2'
                />
            </svg>
        </OptionIcon>
    )
}

function MaskIcon({ src }: { src: string }) {
    return (
        <span
            aria-hidden
            className='inline-block h-6 w-6 bg-current mask-contain mask-center mask-no-repeat'
            style={{
                maskImage: `url(${src})`,
                WebkitMaskImage: `url(${src})`,
            }}
        />
    )
}

function HangulIcon() {
    return (
        <svg width='24' height='24' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M8 4v2H4v2h2.39C5.55 8.74 5 9.8 5 11c0 2.2 1.8 4 4 4s4-1.8 4-4c0-1.2-.55-2.26-1.39-3H14V6h-4V4m5 0v12h2v-5h3V9h-3V4M9 9c1.12 0 2 .88 2 2s-.88 2-2 2s-2-.88-2-2s.88-2 2-2m-2 7v4h10v-2H9v-2Z'
            />
        </svg>
    )
}

function UnshuffledIcon() {
    return (
        <svg width='24' height='24' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M14 20v-2h2.6l-3.175-3.175L14.85 13.4L18 16.55V14h2v6zm-8.6 0L4 18.6L16.6 6H14V4h6v6h-2V7.4zm3.775-9.425L4 5.4L5.4 4l5.175 5.175z'
            />
        </svg>
    )
}

function ClassicIcon() {
    return (
        <svg width='24' height='24' viewBox='0 0 24 24' aria-hidden>
            <rect x='3' y='3' width='7' height='7' rx='1.5' fill='currentColor' />
            <rect
                x='14'
                y='3'
                width='7'
                height='7'
                rx='1.5'
                fill='currentColor'
                opacity='0.45'
            />
            <rect
                x='3'
                y='14'
                width='7'
                height='7'
                rx='1.5'
                fill='currentColor'
                opacity='0.7'
            />
            <rect
                x='14'
                y='14'
                width='7'
                height='7'
                rx='1.5'
                fill='currentColor'
                opacity='0.3'
            />
        </svg>
    )
}

function YouTubeIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 512 512' aria-hidden>
            <path
                fill='currentColor'
                d='M508.64 148.79c0-45-33.1-81.2-74-81.2C379.24 65 322.74 64 265 64h-18c-57.6 0-114.2 1-169.6 3.6C36.6 67.6 3.5 104 3.5 149C1 184.59-.06 220.19 0 255.79q-.15 53.4 3.4 106.9c0 45 33.1 81.5 73.9 81.5c58.2 2.7 117.9 3.9 178.6 3.8q91.2.3 178.6-3.8c40.9 0 74-36.5 74-81.5c2.4-35.7 3.5-71.3 3.4-107q.34-53.4-3.26-106.9M207 353.89v-196.5l145 98.2Z'
            />
        </svg>
    )
}

function InstagramIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z'
            />
        </svg>
    )
}

function TikTokIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z'
            />
        </svg>
    )
}

function XIcon() {
    return (
        <svg className='h-5 w-5' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M22.46 6c-.77.35-1.6.58-2.46.69c.88-.53 1.56-1.37 1.88-2.38c-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29c0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15c0 1.49.75 2.81 1.91 3.56c-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.2 4.2 0 0 1-1.93.07a4.28 4.28 0 0 0 4 2.98a8.52 8.52 0 0 1-5.33 1.84q-.51 0-1.02-.06C3.44 20.29 5.7 21 8.12 21C16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56c.84-.6 1.56-1.36 2.14-2.23'
            />
        </svg>
    )
}
