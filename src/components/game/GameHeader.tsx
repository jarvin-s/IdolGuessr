'use client'

import { useState, type ReactNode } from 'react'
import FilterModal from '../filters/FilterModal'
import Navbar, {
    navButtonClass,
    type NavGameMode,
} from '@/components/layout/Navbar'
import type { ImageMode, InfiniteDifficulty } from '@/utils/difficulty'

interface GameHeaderProps {
    timer: string
    onShowHelp?: () => void
    onShowFeedback?: () => void
    onShowHistory?: () => void
    historyLabel?: string
    gameMode: NavGameMode
    onGameModeChange: (
        mode: 'daily' | 'unlimited',
        filter?: 'boy-group' | 'girl-group' | 'both',
        genFilter?: number[],
        difficulty?: InfiniteDifficulty,
        imageMode?: ImageMode
    ) => void | Promise<unknown>
    showModeToggle?: boolean
    currentStreak?: number
    onLogoClick?: () => void
    onEndRun?: () => void
    isChallenge?: boolean
    className?: string
}

const meshGradient =
    'linear-gradient(115deg, #fc67fa 0%, #f4c4f3 43%,#7fd6fb 67%, #7f53ac 100%)'

export default function GameHeader({
    timer,
    onShowHelp,
    onShowFeedback,
    onShowHistory,
    historyLabel,
    gameMode,
    onGameModeChange,
    showModeToggle = true,
    currentStreak,
    onLogoClick,
    onEndRun,
    isChallenge = false,
    className = '',
}: GameHeaderProps) {
    const [menuActive, setMenuActive] = useState(false)
    const [showFilterModal, setShowFilterModal] = useState(false)
    const showTimer =
        Boolean(timer) &&
        (gameMode === 'daily' || gameMode === 'classic') &&
        !isChallenge

    const modeToggle: ReactNode = showModeToggle ? (
        <button
            type='button'
            onClick={() => {
                if (gameMode === 'daily') {
                    setShowFilterModal(true)
                } else {
                    onGameModeChange('daily')
                }
            }}
            className={`flex size-[33px] items-center justify-center rounded-full min-[600px]:size-[38px] ${navButtonClass}`}
            aria-label='View game mode'
            style={
                gameMode === 'daily'
                    ? { background: meshGradient }
                    : { background: 'black' }
            }
        >
            <GameModeIcon gameMode={gameMode} />
        </button>
    ) : null

    return (
        <>
            <div
                className={`${className}${menuActive ? ' relative' : ''}`}
                style={menuActive ? { zIndex: 9500 } : undefined}
            >
                <Navbar
                    timer={showTimer ? timer : undefined}
                    tools={modeToggle}
                    onLogoClick={onLogoClick}
                    onShowHelp={onShowHelp}
                    onShowFeedback={onShowFeedback}
                    onShowHistory={onShowHistory}
                    historyLabel={historyLabel}
                    onMenuActiveChange={setMenuActive}
                    gameMode={gameMode}
                    currentStreak={isChallenge ? undefined : currentStreak}
                    onEndRun={onEndRun}
                />
            </div>

            {showModeToggle ? (
                <FilterModal
                    isOpen={showFilterModal}
                    onClose={() => setShowFilterModal(false)}
                    onConfirm={async (filter, genFilter, difficulty, imageMode) => {
                        await onGameModeChange(
                            'unlimited',
                            filter,
                            genFilter,
                            difficulty,
                            imageMode
                        )
                        setShowFilterModal(false)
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
