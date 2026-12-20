'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { InputMode } from '@/utils/inputMode'
import { loadInputTip, saveInputTip, type InputTipState } from '@/utils/inputModeTip'

const THRESHOLD = 3

export function useInputModeTip({
    notInList,
    inputMode,
    active,
}: {
    notInList: boolean
    inputMode: InputMode
    active: boolean
}): { visible: boolean; accept: () => void; dismiss: () => void } {
    const [visible, setVisible] = useState(false)
    const stateRef = useRef<InputTipState>({ misses: 0, done: false })
    const loadedRef = useRef(false)
    const prevNotInList = useRef(notInList)

    useEffect(() => {
        if (!loadedRef.current) {
            stateRef.current = loadInputTip()
            loadedRef.current = true
        }
        if (stateRef.current.done || inputMode !== 'keyboard' || !active) return
        if (stateRef.current.misses >= THRESHOLD) setVisible(true)
    }, [inputMode, active])

    useEffect(() => {
        if (!loadedRef.current) {
            stateRef.current = loadInputTip()
            loadedRef.current = true
        }
        const rising = notInList && !prevNotInList.current
        prevNotInList.current = notInList
        if (!rising) return
        const state = stateRef.current
        if (state.done || inputMode !== 'keyboard' || !active) return
        const next = { misses: state.misses + 1, done: false }
        stateRef.current = next
        saveInputTip(next)
        if (next.misses >= THRESHOLD) setVisible(true)
    }, [notInList, inputMode, active])

    const finish = useCallback(() => {
        const next = { misses: stateRef.current.misses, done: true }
        stateRef.current = next
        saveInputTip(next)
        setVisible(false)
    }, [])

    useEffect(() => {
        if (!visible) return
        if (active && inputMode === 'keyboard') return
        finish()
    }, [active, inputMode, visible, finish])

    return { visible, accept: finish, dismiss: finish }
}
