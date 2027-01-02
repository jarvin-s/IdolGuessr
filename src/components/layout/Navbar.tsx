'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useFeedbackUnread } from '@/hooks/useFeedbackUnread'
import { useClassicLayoutTip } from '@/utils/classicLayout'
import AccountPill from './navbar/AccountPill'
import ClassicLayoutTip from './navbar/ClassicLayoutTip'
import MenuPanel from './navbar/MenuPanel'
import MenuToggle from './navbar/MenuToggle'
import NavBar from './navbar/NavBar'
import NavLogo from './navbar/NavLogo'
import NavModals from './navbar/NavModals'
import NavTools from './navbar/NavTools'
import { gameFromPath, type NavGameMode } from './navbar/navRoutes'
import { useNavMenu } from './navbar/useNavMenu'
import './navbar.css'

export type { NavGameMode } from './navbar/navRoutes'
export { navButtonClass } from './navbar/NavButton'

interface NavbarProps {
    timer?: string
    tools?: ReactNode
    onLogoClick?: () => void
    onShowHelp?: () => void
    onShowFeedback?: () => void
    onShowHistory?: () => void
    historyLabel?: string
    onMenuActiveChange?: (active: boolean) => void
    gameMode?: NavGameMode
    currentStreak?: number
    onEndRun?: () => void
}

export default function Navbar({
    timer,
    tools,
    onLogoClick,
    onShowHelp,
    onShowFeedback,
    onShowHistory,
    historyLabel,
    onMenuActiveChange,
    gameMode = 'daily',
    currentStreak,
    onEndRun,
}: NavbarProps) {
    const router = useRouter()
    const pathname = usePathname()
    const { profile, isGuest } = useAuth()
    const feedbackUnread = useFeedbackUnread()
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [feedbackOpen, setFeedbackOpen] = useState(false)
    const menu = useNavMenu(onMenuActiveChange)
    const layoutTip = useClassicLayoutTip()

    const accountLabel = isGuest
        ? 'Sign in'
        : profile?.nickname?.trim() || 'Account'
    const showTools =
        tools != null || currentStreak !== undefined || Boolean(timer) || Boolean(onEndRun)

    const go = (href: string) => {
        menu.setPicker(null)
        menu.setOpen(false)
        if (pathname !== href) router.push(href, { scroll: false })
    }

    const openAccount = () => {
        menu.closeMenu(() =>
            router.push(isGuest ? '/sign-in' : '/profile', { scroll: false })
        )
    }

    return (
        <>
            <div
                className={`navbar-container sticky top-0 mb-[10px] box-border w-full bg-transparent px-[10px] py-[7px] min-[768px]:px-4 min-[768px]:py-[10px] ${
                    menu.present ? 'z-[9500]' : 'z-[100]'
                }`}
            >
                <div className='relative mx-auto max-w-[800px]'>
                    <NavBar open={menu.open}>
                        <div className='flex min-w-0 items-center gap-3 min-[600px]:gap-[14px]'>
                            <MenuToggle
                                open={menu.open}
                                unread={feedbackUnread}
                                buttonRef={menu.toggleRef}
                                onClick={() =>
                                    menu.open
                                        ? menu.closeMenu()
                                        : menu.openMenu()
                                }
                            />
                            <NavLogo
                                onClick={
                                    onLogoClick
                                        ? () => menu.closeMenu(onLogoClick)
                                        : undefined
                                }
                                onNavigate={() => menu.closeMenu()}
                            />
                        </div>
                        <div className='ml-2 flex shrink-0 items-center gap-1.5'>
                            {showTools ? (
                                <NavTools
                                    open={menu.open}
                                    inert={menu.present}
                                    tools={tools}
                                    timer={timer}
                                    currentStreak={currentStreak}
                                    onEndRun={onEndRun}
                                />
                            ) : null}
                            <AccountPill
                                open={menu.open}
                                label={accountLabel}
                                avatarUrl={profile?.avatar_url}
                                onClick={openAccount}
                            />
                        </div>
                    </NavBar>
                    <MenuPanel
                        open={menu.open}
                        active={gameFromPath(pathname)}
                        gameMode={gameMode}
                        feedbackUnread={feedbackUnread}
                        canScroll={menu.canScroll}
                        panelRef={menu.panelRef}
                        scrollRef={menu.scrollRef}
                        onExitComplete={menu.finishClose}
                        onOpenPicker={menu.setPicker}
                        onGo={go}
                        closeMenu={menu.closeMenu}
                        onShowHelp={onShowHelp}
                        onShowFeedback={onShowFeedback}
                        onShowHistory={onShowHistory}
                        historyLabel={historyLabel}
                        onOpenSettings={() => {
                            layoutTip.dismiss()
                            setSettingsOpen(true)
                        }}
                        onOpenFeedback={() => setFeedbackOpen(true)}
                    />
                    {menu.present ? (
                        <div
                            className='fixed inset-0 z-0 bg-transparent'
                            onClick={() => menu.closeMenu()}
                        />
                    ) : null}
                    <ClassicLayoutTip
                        visible={layoutTip.visible && !menu.present}
                        onDismiss={layoutTip.dismiss}
                        onOpenSettings={() => {
                            layoutTip.dismiss()
                            setSettingsOpen(true)
                        }}
                    />
                </div>
            </div>
            <NavModals
                picker={menu.picker}
                setPicker={menu.setPicker}
                settingsOpen={settingsOpen}
                feedbackOpen={feedbackOpen}
                gameMode={gameMode}
                onCloseSettings={() => setSettingsOpen(false)}
                onCloseFeedback={() => setFeedbackOpen(false)}
                onGo={go}
                showFeedbackModal={!onShowFeedback}
            />
        </>
    )
}
