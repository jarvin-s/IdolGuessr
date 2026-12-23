'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export default function TruncatedName({
    name,
    className = '',
}: {
    name: string
    className?: string
}) {
    const ref = useRef<HTMLSpanElement>(null)
    const tooltipId = useId()
    const reduce = useReducedMotion()
    const [truncated, setTruncated] = useState(false)
    const [open, setOpen] = useState(false)
    const [coords, setCoords] = useState({ top: 0, left: 0 })
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        const el = ref.current
        if (!el) return

        const check = () => {
            setTruncated(el.scrollWidth > el.clientWidth + 1)
        }

        check()
        const observer = new ResizeObserver(check)
        observer.observe(el)
        return () => observer.disconnect()
    }, [name])

    useEffect(() => {
        if (!truncated) setOpen(false)
    }, [truncated])

    const place = () => {
        const el = ref.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        setCoords({
            top: rect.top - 6,
            left: rect.left + rect.width / 2,
        })
    }

    const show = () => {
        if (!truncated) return
        place()
        setOpen(true)
    }

    const hide = () => setOpen(false)

    useEffect(() => {
        if (!open) return
        const onMove = () => place()
        window.addEventListener('scroll', onMove, true)
        window.addEventListener('resize', onMove)
        return () => {
            window.removeEventListener('scroll', onMove, true)
            window.removeEventListener('resize', onMove)
        }
    }, [open])

    return (
        <>
            <span
                ref={ref}
                className={className}
                tabIndex={truncated ? 0 : undefined}
                aria-describedby={open ? tooltipId : undefined}
                onMouseEnter={show}
                onMouseLeave={hide}
                onFocus={show}
                onBlur={hide}
            >
                {name}
            </span>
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
                                      className='block max-w-[16rem] rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-semibold whitespace-nowrap text-black shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                                  >
                                      {name}
                                  </motion.span>
                              </span>
                          ) : null}
                      </AnimatePresence>,
                      document.body
                  )
                : null}
        </>
    )
}
