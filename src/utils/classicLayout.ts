'use client'

import { useEffect, useState } from 'react'
import {
    getProfile,
    playerReady,
    savePlayerSettings,
    subscribePlayer,
} from '@/lib/player'

export type ClassicLayout = 'cards' | 'horizontal'

const LAYOUT_KEY = 'idol-guessr-classic-layout'
const TIP_KEY = 'idol-guessr-classic-layout-tip'
const CHANGE_EVENT = 'idol-guessr-classic-layout-change'
const MOBILE_QUERY = '(max-width: 767px)'

function isClassicLayout(value: unknown): value is ClassicLayout {
    return value === 'cards' || value === 'horizontal'
}

export function loadClassicLayout(): ClassicLayout | null {
    if (typeof window === 'undefined') return null
    const stored = localStorage.getItem(LAYOUT_KEY)
    if (isClassicLayout(stored)) return stored
    const fromProfile = getProfile()?.seen_notices?.classic_layout
    if (!isClassicLayout(fromProfile)) return null
    localStorage.setItem(LAYOUT_KEY, fromProfile)
    return fromProfile
}

export function saveClassicLayout(layout: ClassicLayout): void {
    localStorage.setItem(LAYOUT_KEY, layout)
    void savePlayerSettings({ seen_notices: { classic_layout: layout } })
    window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function classicLayoutTipSeen(): boolean {
    if (typeof window === 'undefined') return true
    if (localStorage.getItem(TIP_KEY) === '1') return true
    return getProfile()?.seen_notices?.classic_layout_tip === true
}

export function markClassicLayoutTipSeen(): void {
    localStorage.setItem(TIP_KEY, '1')
    void savePlayerSettings({ seen_notices: { classic_layout_tip: true } })
    window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useClassicLayout(): {
    cards: boolean
    setCards: (cards: boolean) => void
} {
    const [preference, setPreference] = useState<ClassicLayout | null>(null)
    const [mobile, setMobile] = useState(false)

    useEffect(() => {
        const media = window.matchMedia(MOBILE_QUERY)
        const sync = () => {
            setMobile(media.matches)
            setPreference(loadClassicLayout())
        }
        sync()
        media.addEventListener('change', sync)
        window.addEventListener(CHANGE_EVENT, sync)
        const unsubscribe = subscribePlayer(sync)
        return () => {
            media.removeEventListener('change', sync)
            window.removeEventListener(CHANGE_EVENT, sync)
            unsubscribe()
        }
    }, [])

    const layout = preference ?? (mobile ? 'cards' : 'horizontal')
    return {
        cards: layout === 'cards',
        setCards: (cards) => {
            const next = cards ? 'cards' : 'horizontal'
            saveClassicLayout(next)
            setPreference(next)
        },
    }
}

let tipState: 'idle' | 'showing' | 'dismissed' = 'idle'

export function useClassicLayoutTip(): {
    visible: boolean
    dismiss: () => void
} {
    const [visible, setVisible] = useState(tipState === 'showing')

    useEffect(() => {
        const sync = () => {
            if (tipState === 'dismissed') {
                setVisible(false)
                return
            }
            if (tipState === 'showing') {
                setVisible(true)
                return
            }
            if (!playerReady() || classicLayoutTipSeen()) return
            tipState = 'showing'
            markClassicLayoutTipSeen()
            setVisible(true)
        }
        sync()
        return subscribePlayer(sync)
    }, [])

    return {
        visible,
        dismiss: () => {
            tipState = 'dismissed'
            markClassicLayoutTipSeen()
            setVisible(false)
        },
    }
}
