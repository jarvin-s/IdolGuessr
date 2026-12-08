'use client'

import { usePathname } from 'next/navigation'
import { createPortal } from 'react-dom'
import ClassicModeModal from '@/components/classic/ClassicModeModal'
import FeedbackModal from '@/components/modals/FeedbackModal'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import SettingsModal from '@/components/modals/SettingsModal'
import VisualModeModal from '@/components/modals/VisualModeModal'
import UnshuffledModeModal from '@/components/unshuffled/UnshuffledModeModal'
import {
    classicMode,
    unshuffledMode,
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
                    <UnshuffledModeModal
                        open={picker === 'unshuffled'}
                        active={unshuffledMode(pathname)}
                        onClose={() => setPicker(null)}
                        onDaily={() => onGo('/unshuffled')}
                        onUnlimited={() => onGo('/unshuffled/infinite')}
                    />
                    <ClassicModeModal
                        open={picker === 'classic'}
                        active={classicMode(pathname)}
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
                        gameMode={gameMode}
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
