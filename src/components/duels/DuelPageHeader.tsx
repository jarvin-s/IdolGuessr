'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import GameHeader from '@/components/game/GameHeader'
import AccountModal from '@/components/modals/AccountModal'
import FeedbackModal from '@/components/modals/FeedbackModal'
import HelpModal from '@/components/modals/HelpModal'
import InfoModal from '@/components/modals/InfoModal'

export default function DuelPageHeader() {
    const router = useRouter()
    const [showInfo, setShowInfo] = useState(false)
    const [showAccount, setShowAccount] = useState(false)
    const [showHelp, setShowHelp] = useState(false)
    const [showFeedback, setShowFeedback] = useState(false)

    return (
        <>
            <GameHeader
                timer=''
                onShowAccount={() => setShowAccount(true)}
                onShowHelp={() => setShowHelp(true)}
                onShowFeedback={() => setShowFeedback(true)}
                gameMode='duels'
                onGameModeChange={() => {}}
                showModeToggle={false}
                onLogoClick={() => router.push('/', { scroll: false })}
            />
            <HelpModal
                isOpen={showHelp}
                onClose={() => setShowHelp(false)}
                onBack={() => {
                    setShowHelp(false)
                    setShowInfo(true)
                }}
            />
            <FeedbackModal
                isOpen={showFeedback}
                onClose={() => setShowFeedback(false)}
                onBack={() => {
                    setShowFeedback(false)
                    setShowInfo(true)
                }}
            />
            <AccountModal
                isOpen={showAccount}
                onClose={() => setShowAccount(false)}
            />
            <InfoModal
                isOpen={showInfo}
                onClose={() => setShowInfo(false)}
                onShowFeedback={() => {
                    setShowInfo(false)
                    setShowFeedback(true)
                }}
                onShowHelp={() => {
                    setShowInfo(false)
                    setShowHelp(true)
                }}
                onShowHistory={() => {}}
                gameMode='unlimited'
            />
        </>
    )
}
