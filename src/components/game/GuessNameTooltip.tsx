'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { GuessDot } from '@/components/theme/FeedbackIcon'

export default function GuessNameTooltip({
    guess,
    name,
    open,
    onOpenChange,
}: {
    guess: 'correct' | 'incorrect' | 'empty'
    name?: string
    open: boolean
    onOpenChange: (open: boolean) => void
}) {
    const root = useRef<HTMLButtonElement>(null)
    const tooltipId = useId()
    const reduce = useReducedMotion()
    const [mounted, setMounted] = useState(false)
    const [coords, setCoords] = useState({ top: 0, left: 0 })
    const label = (name?.trim() ?? '').toUpperCase()
    const canShow = guess === 'incorrect' && label.length > 0

    useEffect(() => {
        setMounted(true)
    }, [])

    const place = () => {
        const el = root.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const half = 72
        setCoords({
            top: rect.top - 8,
            left: Math.min(
                Math.max(rect.left + rect.width / 2, half),
                window.innerWidth - half,
            ),
        })
    }

    useEffect(() => {
        if (!open || !canShow) return
        place()
        const onMove = () => place()
        window.addEventListener('scroll', onMove, true)
        window.addEventListener('resize', onMove)
        return () => {
            window.removeEventListener('scroll', onMove, true)
            window.removeEventListener('resize', onMove)
        }
    }, [open, canShow])

    useEffect(() => {
        if (!open) return
        const onPointer = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) onOpenChange(false)
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onOpenChange(false)
        }
        window.addEventListener('pointerdown', onPointer)
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('keydown', onKey)
        }
    }, [open, onOpenChange])

    if (!canShow) {
        return <GuessDot guess={guess} />
    }

    return (
        <>
            <button
                ref={root}
                type='button'
                aria-label={`Wrong guess: ${label}`}
                aria-describedby={open ? tooltipId : undefined}
                aria-expanded={open}
                className='flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-full md:h-4 md:w-4'
                onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') {
                        place()
                        onOpenChange(true)
                    }
                }}
                onPointerLeave={(event) => {
                    if (event.pointerType === 'mouse') onOpenChange(false)
                }}
                onClick={(event) => {
                    event.preventDefault()
                    place()
                    const mouseClick =
                        event.detail !== 0 &&
                        window.matchMedia('(hover: hover) and (pointer: fine)')
                            .matches
                    onOpenChange(mouseClick ? true : !open)
                }}
            >
                <GuessDot guess={guess} />
            </button>
            {mounted
                ? createPortal(
                      <AnimatePresence>
                          {open ? (
                              <span
                                  className='pointer-events-none fixed z-[700]'
                                  style={{
                                      top: coords.top,
                                      left: coords.left,
                                      transform: 'translate(-50%, -100%)',
                                  }}
                              >
                                  <motion.span
                                      id={tooltipId}
                                      role='tooltip'
                                      initial={
                                          reduce
                                              ? { opacity: 0 }
                                              : { opacity: 0, y: 4 }
                                      }
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={
                                          reduce
                                              ? { opacity: 0 }
                                              : { opacity: 0, y: 4 }
                                      }
                                      transition={{ duration: 0.15 }}
                                      className='block max-w-[12rem] truncate rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-semibold whitespace-nowrap text-black shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                                  >
                                      {label}
                                  </motion.span>
                              </span>
                          ) : null}
                      </AnimatePresence>,
                      document.body,
                  )
                : null}
        </>
    )
}
