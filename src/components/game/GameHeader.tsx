'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import FilterModal from '../filters/FilterModal'
import NavMenu, {
    AccountButton,
    BrandMark,
    menuSurface,
    type MenuAnchor,
    type NavGameMode,
} from '@/components/layout/NavMenu'
import { useFeedbackUnread } from '@/hooks/useFeedbackUnread'
import type { ImageMode, InfiniteDifficulty } from '@/utils/difficulty'

interface GameHeaderProps {
    timer: string
    onShowAccount?: () => void
    onShowHelp?: () => void
    onShowFeedback?: () => void
    onShowHistory?: () => void
    gameMode: NavGameMode
    onGameModeChange: (
        mode: 'daily' | 'unlimited',
        filter?: 'boy-group' | 'girl-group' | 'both',
        genFilter?: number[],
        difficulty?: InfiniteDifficulty,
        imageMode?: ImageMode
    ) => void
    showModeToggle?: boolean
    currentStreak?: number
    onLogoClick?: () => void
    isChallenge?: boolean
    className?: string
}

const meshGradient =
    'linear-gradient(115deg, #fc67fa 0%, #f4c4f3 43%,#7fd6fb 67%, #7f53ac 100%)'

export default function GameHeader({
    timer,
    onShowAccount,
    onShowHelp,
    onShowFeedback,
    onShowHistory,
    gameMode,
    onGameModeChange,
    showModeToggle = true,
    currentStreak,
    onLogoClick,
    isChallenge = false,
    className = '',
}: GameHeaderProps) {
    const [menuOpen, setMenuOpen] = useState(false)
    const [menuAnchor, setMenuAnchor] = useState<MenuAnchor>({
        top: 0,
        left: 0,
        width: 0,
    })
    const [showFilterModal, setShowFilterModal] = useState(false)
    const pillRef = useRef<HTMLDivElement>(null)
    const feedbackUnread = useFeedbackUnread()
    const showTimer =
        Boolean(timer) &&
        (gameMode === 'daily' || gameMode === 'classic') &&
        !isChallenge
    const showStreak = !isChallenge && currentStreak !== undefined

    useLayoutEffect(() => {
        const node = pillRef.current
        if (!menuOpen || !node) return
        const measure = () => {
            const rect = node.getBoundingClientRect()
            setMenuAnchor({
                top: rect.bottom,
                left: rect.left,
                width: rect.width,
            })
        }
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        window.addEventListener('resize', measure)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', measure)
        }
    }, [menuOpen])

    return (
        <>
            <div
                className={`sticky top-0 z-[640] flex w-full shrink-0 flex-col ${className}`}
            >
                <div
                    ref={pillRef}
                    className={`mx-3 mt-2 mb-1 flex items-center gap-2 border border-pink-600 px-1.5 py-1 text-white sm:mx-4 ${menuSurface} ${
                        menuOpen
                            ? 'rounded-t-[1.75rem] rounded-b-none border-b-transparent'
                            : 'rounded-full'
                    }`}
                >
                    <button
                        type='button'
                        onClick={() => setMenuOpen((open) => !open)}
                        className='relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/10'
                        aria-label={
                            menuOpen
                                ? 'Close menu'
                                : feedbackUnread > 0
                                  ? `Open menu, ${feedbackUnread} feedback ${feedbackUnread === 1 ? 'reply' : 'replies'}`
                                  : 'Open menu'
                        }
                        aria-expanded={menuOpen}
                    >
                        <HamburgerIcon />
                        {feedbackUnread > 0 ? (
                            <span
                                aria-hidden
                                className='absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-pink-500 ring-2 ring-zinc-900'
                            />
                        ) : null}
                    </button>

                    <BrandMark
                        tone='onDark'
                        onClick={onLogoClick}
                        className='min-w-0 flex-1'
                    />

                    <div className='ml-auto flex shrink-0 items-center gap-1.5'>
                        {showStreak ? (
                            <div
                                className='flex items-center gap-0.5 text-[#e09200]'
                                aria-label={`Streak ${currentStreak}`}
                            >
                                <FireIcon />
                                <span className='text-lg font-bold tabular-nums'>
                                    {currentStreak}
                                </span>
                            </div>
                        ) : null}

                        {onShowAccount ? (
                            <AccountButton onClick={onShowAccount} />
                        ) : null}

                        {showModeToggle ? (
                            <button
                                type='button'
                                onClick={() => {
                                    if (gameMode === 'daily') {
                                        setShowFilterModal(true)
                                    } else {
                                        onGameModeChange('daily')
                                    }
                                }}
                                className='flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors'
                                aria-label='View game mode'
                                style={
                                    gameMode === 'daily'
                                        ? { background: meshGradient }
                                        : { background: 'black' }
                                }
                            >
                                <GameModeIcon gameMode={gameMode} />
                            </button>
                        ) : null}
                    </div>
                </div>

                {showTimer ? (
                    <div
                        className={`flex items-baseline justify-end gap-2 px-4 pb-1.5 ${menuOpen ? 'invisible' : ''}`}
                    >
                        <span className='text-[10px] font-medium tracking-widest text-gray-400 dark:text-zinc-500'>
                            NEXT IDOL
                        </span>
                        <span className='font-mono text-sm font-bold text-black tabular-nums dark:text-zinc-100'>
                            {timer}
                        </span>
                    </div>
                ) : null}
            </div>

            <NavMenu
                open={menuOpen}
                anchor={menuAnchor}
                onClose={() => setMenuOpen(false)}
                onLogoClick={onLogoClick}
                onShowAccount={onShowAccount}
                onShowHelp={onShowHelp}
                onShowFeedback={onShowFeedback}
                onShowHistory={onShowHistory}
                gameMode={gameMode}
                feedbackUnread={feedbackUnread}
            />

            {showModeToggle ? (
                <FilterModal
                    isOpen={showFilterModal}
                    onClose={() => setShowFilterModal(false)}
                    onConfirm={(filter, genFilter, difficulty, imageMode) => {
                        setShowFilterModal(false)
                        onGameModeChange(
                            'unlimited',
                            filter,
                            genFilter,
                            difficulty,
                            imageMode
                        )
                    }}
                />
            ) : null}
        </>
    )
}

function GameModeIcon({ gameMode }: { gameMode: NavGameMode }) {
    if (gameMode === 'unlimited' || gameMode === 'hangul') {
        return (
            <svg width='23' height='23' viewBox='0 0 24 24' aria-hidden>
                <path
                    fill='white'
                    d='M9 3V1h6v2zm3 19q-1.85 0-3.488-.712T5.65 19.35t-1.937-2.863T3 13t.713-3.488T5.65 6.65t2.863-1.937T12 4q1.55 0 2.975.5t2.675 1.45l1.4-1.4l1.4 1.4l-1.4 1.4Q20 8.6 20.5 10.025T21 13q0 1.85-.713 3.488T18.35 19.35t-2.863 1.938T12 22m-2-5l6-4l-6-4z'
                />
            </svg>
        )
    }
    return (
        <svg width='23' height='23' viewBox='0 0 56 56' aria-hidden>
            <path
                fill='white'
                d='M28 20.851C30.784 16.773 36.045 14 41 14c7.18 0 13 5.82 13 13s-5.82 13-13 13c-4.955 0-10.216-2.773-13-6.851C25.216 37.227 19.955 40 15 40C7.82 40 2 34.18 2 27s5.82-13 13-13c4.955 0 10.216 2.773 13 6.851M15 34c4.475 0 9-3.732 9-7s-4.525-7-9-7a7 7 0 1 0 0 14m26 0a7 7 0 0 0 0-14c-4.475 0-9 3.732-9 7s4.525 7 9 7'
            />
        </svg>
    )
}

function FireIcon() {
    return (
        <svg width='22' height='22' viewBox='0 0 24 24' aria-hidden>
            <path
                fill='#e09200'
                d='M12.832 21.801c3.126-.626 7.168-2.875 7.168-8.69c0-5.291-3.873-8.815-6.658-10.434c-.619-.36-1.342.113-1.342.828v1.828c0 1.442-.606 4.074-2.29 5.169c-.86.559-1.79-.278-1.894-1.298l-.086-.838c-.1-.974-1.092-1.565-1.87-.971C4.461 8.46 3 10.33 3 13.11C3 20.221 8.289 22 10.933 22q.232 0 .484-.015c.446-.056 0 .099 1.415-.185'
            />
            <path
                fill='#faeb9f'
                d='M8 18.444c0 2.62 2.111 3.43 3.417 3.542c.446-.056 0 .099 1.415-.185C13.871 21.434 15 20.492 15 18.444c0-1.297-.819-2.098-1.46-2.473c-.196-.115-.424.03-.441.256c-.056.718-.746 1.29-1.215.744c-.415-.482-.59-1.187-.59-1.638v-.59c0-.354-.357-.59-.663-.408C9.495 15.008 8 16.395 8 18.445'
            />
        </svg>
    )
}

function HamburgerIcon() {
    return (
        <svg className='h-6 w-6' viewBox='0 0 24 24' fill='none' aria-hidden>
            <path
                d='M4 7h16M4 12h16M4 17h16'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
            />
        </svg>
    )
}
