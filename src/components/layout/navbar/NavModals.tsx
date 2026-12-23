'use client'

import { usePathname } from 'next/navigation'
import { createPortal } from 'react-dom'
import FeedbackModal from '@/components/modals/FeedbackModal'
import GameModeModal from '@/components/modals/GameModeModal'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import SettingsModal from '@/components/modals/SettingsModal'
import VisualModeModal from '@/components/modals/VisualModeModal'
import {
    playModeFor,
    type GameId,
    type NavGameMode,
} from './navRoutes'

export default function NavModals({
    picker,
    setPicker,
    settingsOpen,
    feedbackOpen,
    gameMode,
    onCloseSettings,
    onCloseFeedback,
    onGo,
    showFeedbackModal,
}: {
    picker: GameId | null
    setPicker: (picker: GameId | null) => void
    settingsOpen: boolean
    feedbackOpen: boolean
    gameMode: NavGameMode
    onCloseSettings: () => void
    onCloseFeedback: () => void
    onGo: (href: string) => void
    showFeedbackModal: boolean
}) {
    const pathname = usePathname()
    const pickerOpen =
        picker === 'classic' ||
        picker === 'visual' ||
        picker === 'unshuffled' ||
        picker === 'song' ||
        picker === 'multiplayer'
    const settingsVisible = settingsOpen || feedbackOpen
    if (!pickerOpen && !settingsVisible) return null

    return createPortal(
        <>
            {pickerOpen ? (
                <div className='fixed inset-0 z-[9700]'>
                    <VisualModeModal
                        open={picker === 'visual'}
                        onClose={() => setPicker(null)}
                        onDaily={() => onGo('/visual')}
                        onInfinite={() => onGo('/visual/infinite')}
                        onChallenge={() => onGo('/challenge')}
                    />
                    <GameModeModal
                        game='unshuffled'
                        open={picker === 'unshuffled'}
                        active={playModeFor('unshuffled', pathname)}
                        onClose={() => setPicker(null)}
                        onDaily={() => onGo('/unshuffled')}
                        onUnlimited={() => onGo('/unshuffled/infinite')}
                    />
                    <GameModeModal
                        game='song'
                        open={picker === 'song'}
                        active={playModeFor('song', pathname)}
                        onClose={() => setPicker(null)}
                        onDaily={() => onGo('/song')}
                        onUnlimited={() => onGo('/song/infinite')}
                    />
                    <GameModeModal
                        game='classic'
                        open={picker === 'classic'}
                        active={playModeFor('classic', pathname)}
                        onClose={() => setPicker(null)}
                        onDaily={() => onGo('/classic')}
                        onUnlimited={() => onGo('/classic/infinite')}
                    />
                    <MultiplayerModeModal
                        open={picker === 'multiplayer'}
                        onClose={() => setPicker(null)}
                        onDuels={() => onGo('/duels')}
                        onParty={() => onGo('/party')}
                    />
                </div>
            ) : null}
            {settingsVisible ? (
                <div className='fixed inset-0 z-[9700]'>
                    <SettingsModal
                        isOpen={settingsOpen}
                        onClose={onCloseSettings}
                        gameMode={gameMode === 'song' ? 'unlimited' : gameMode}
                    />
                    {showFeedbackModal ? (
                        <FeedbackModal
                            isOpen={feedbackOpen}
                            onClose={onCloseFeedback}
                            onBack={onCloseFeedback}
                        />
                    ) : null}
                </div>
            ) : null}
        </>,
        document.body
    )
}
