'use client'

import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import toast, { Toaster } from 'react-hot-toast'
import SeatBadge from '@/components/duels/SeatBadge'
import { useLiveAnnouncement } from '@/hooks/useLiveAnnouncement'
import type { Announcement } from '@/lib/supabase'

function AnnouncementToast({
    announcement,
    toastId,
    visible,
}: {
    announcement: Announcement
    toastId: string
    visible: boolean
}) {
    const reduce = useReducedMotion() === true

    return (
        <motion.div
            className="pointer-events-auto flex w-[calc(100vw-1.5rem)] max-w-md items-start gap-5 rounded-md border border-pink-600 bg-gradient-to-r from-pink-50 via-white to-pink-100 p-5 shadow-2xl ring-2 ring-pink-400/10 dark:from-zinc-900 dark:via-zinc-950 dark:to-zinc-900"
            initial={
                reduce
                    ? { opacity: 0 }
                    : { opacity: 0.3, scale: 0.96, y: -24 }
            }
            animate={
                visible
                    ? reduce
                        ? { opacity: 1 }
                        : {
                              opacity: [0.3, 1, 1],
                              scale: [0.96, 1.04, 1],
                              y: [-24, 2, 0],
                          }
                    : reduce
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: -16 }
            }
            transition={
                reduce
                    ? { duration: 0.15 }
                    : visible
                      ? {
                            duration: 0.33,
                            times: [0, 0.8, 1],
                            ease: [0.43, 1.3, 0.46, 1],
                        }
                      : { duration: 0.2, ease: 'easeIn' }
            }
        >
            <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center gap-2">
                    <span className="font-extrabold text-base tracking-wide text-pink-700 drop-shadow-lg dark:text-pink-700">
                        IdolGuessr
                    </span>
                    <SeatBadge kind="creator" />
                </div>
                <p className="min-w-0 flex-1 text-lg leading-relaxed font-medium break-words whitespace-pre-wrap text-zinc-800 drop-shadow-sm dark:text-zinc-100">
                    {announcement.message}
                </p>
            </div>
            <button
                type="button"
                onClick={() => toast.dismiss(toastId)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-pink-200 bg-pink-100 shadow transition-colors hover:bg-pink-200 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                aria-label="Close announcement"
            >
                <svg
                    className="h-4 w-4 text-pink-600 dark:text-pink-300"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                    />
                </svg>
            </button>
        </motion.div>
    )
}

export default function LiveAnnouncementBanner() {
    const announcement = useLiveAnnouncement()
    const shownKeyRef = useRef<string | null>(null)

    useEffect(() => {
        const hideKey = announcement
            ? `${announcement.id}:${announcement.updated_at}`
            : null

        if (!announcement || !hideKey) {
            if (shownKeyRef.current) {
                toast.dismiss(shownKeyRef.current)
                shownKeyRef.current = null
            }
            return
        }

        if (shownKeyRef.current === hideKey) return

        if (shownKeyRef.current) toast.dismiss(shownKeyRef.current)
        shownKeyRef.current = hideKey

        toast.custom(
            (t) => (
                <AnnouncementToast
                    announcement={announcement}
                    toastId={t.id}
                    visible={t.visible}
                />
            ),
            {
                id: hideKey,
                duration:
                    announcement.display_seconds == null
                        ? Infinity
                        : announcement.display_seconds * 1000,
                position: 'top-center',
            }
        )
    }, [announcement])

    return (
        <Toaster
            position="top-center"
            gutter={0}
            containerStyle={{ top: 16, zIndex: 260 }}
        />
    )
}
