'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

export default function InfoTooltip({
    label,
    children,
    content,
    className = 'relative',
    buttonClassName,
    panelClassName,
}: {
    label: string
    children: ReactNode
    content: ReactNode | ((close: () => void) => ReactNode)
    className?: string
    buttonClassName: string
    panelClassName: string
}) {
    const [open, setOpen] = useState(false)
    const [pinned, setPinned] = useState(false)
    const root = useRef<HTMLSpanElement>(null)
    const shown = open || pinned

    const close = () => {
        setPinned(false)
        setOpen(false)
    }

    useEffect(() => {
        if (!pinned) return
        const onPointer = (event: MouseEvent) => {
            if (!root.current?.contains(event.target as Node)) close()
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close()
        }
        window.addEventListener('mousedown', onPointer)
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('mousedown', onPointer)
            window.removeEventListener('keydown', onKey)
        }
    }, [pinned])

    return (
        <span
            ref={root}
            className={className}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
        >
            <button
                type='button'
                aria-expanded={shown}
                aria-label={label}
                onClick={() => setPinned((current) => !current)}
                className={buttonClassName}
            >
                {children}
            </button>
            <AnimatePresence>
                {shown ? (
                    <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        role='tooltip'
                        className={panelClassName}
                    >
                        {typeof content === 'function' ? content(close) : content}
                    </motion.span>
                ) : null}
            </AnimatePresence>
        </span>
    )
}
