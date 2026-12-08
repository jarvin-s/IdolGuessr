'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameId } from './navRoutes'

export function useNavMenu(onMenuActiveChange?: (active: boolean) => void) {
    const pathname = usePathname()
    const [open, setOpen] = useState(false)
    const [present, setPresent] = useState(false)
    const [picker, setPicker] = useState<GameId | null>(null)
    const [canScroll, setCanScroll] = useState(false)

    const toggleRef = useRef<HTMLButtonElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    const scrollRef = useRef<HTMLDivElement>(null)
    const pending = useRef<(() => void) | null>(null)
    const finishing = useRef(false)
    const openRef = useRef(false)
    const presentRef = useRef(false)
    const overflowBefore = useRef<string | null>(null)
    const onMenuActiveChangeRef = useRef(onMenuActiveChange)
    const pathnameRef = useRef(pathname)
    onMenuActiveChangeRef.current = onMenuActiveChange
    openRef.current = open
    presentRef.current = present

    const lockScroll = useCallback(() => {
        if (overflowBefore.current !== null) return
        overflowBefore.current = document.body.style.overflow
        document.body.style.overflow = 'hidden'
    }, [])

    const unlockScroll = useCallback(() => {
        if (overflowBefore.current === null) return
        document.body.style.overflow = overflowBefore.current
        overflowBefore.current = null
    }, [])

    const finishClose = useCallback(() => {
        if (!presentRef.current || openRef.current || finishing.current) return
        finishing.current = true
        setPresent(false)
        unlockScroll()
        onMenuActiveChangeRef.current?.(false)
        const next = pending.current
        pending.current = null
        next?.()
    }, [unlockScroll])

    const openMenu = useCallback(() => {
        pending.current = null
        finishing.current = false
        lockScroll()
        onMenuActiveChangeRef.current?.(true)
        setPresent(true)
        setOpen(true)
    }, [lockScroll])

    const closeMenu = useCallback(
        (after?: () => void) => {
            setPicker(null)
            if (!present) {
                after?.()
                return
            }
            if (!open) {
                const previous = pending.current
                pending.current = () => {
                    previous?.()
                    after?.()
                }
                return
            }
            pending.current = after ?? null
            setOpen(false)
            toggleRef.current?.focus()
        },
        [open, present]
    )

    useEffect(() => {
        if (pathnameRef.current === pathname) return
        pathnameRef.current = pathname
        setPicker(null)
        setOpen(false)
    }, [pathname])

    useEffect(() => {
        if (!open) return
        const frame = requestAnimationFrame(() => panelRef.current?.focus())
        return () => cancelAnimationFrame(frame)
    }, [open])

    useEffect(() => {
        if (!open) return
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            if (picker) {
                setPicker(null)
                return
            }
            closeMenu()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, picker, closeMenu])

    useEffect(() => unlockScroll, [unlockScroll])

    useEffect(() => {
        const node = scrollRef.current
        if (!node || !present) return
        const update = () => {
            setCanScroll(
                node.scrollTop + node.clientHeight < node.scrollHeight - 2
            )
        }
        update()
        node.addEventListener('scroll', update, { passive: true })
        const observer = new ResizeObserver(update)
        observer.observe(node)
        for (const child of node.children) observer.observe(child)
        return () => {
            node.removeEventListener('scroll', update)
            observer.disconnect()
        }
    }, [present, open])

    return {
        open,
        present,
        picker,
        setPicker,
        setOpen,
        canScroll,
        openMenu,
        closeMenu,
        finishClose,
        toggleRef,
        panelRef,
        scrollRef,
    }
}
