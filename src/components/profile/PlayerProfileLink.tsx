'use client'

import {
    useEffect,
    useId,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import PlayerAvatar from '@/components/leaderboard/PlayerAvatar'
import AwardList from '@/components/profile/AwardList'
import {
    findProfileStreak,
    formatJoinedDate,
    winRate,
} from '@/lib/profileStats'
import {
    fetchPublicProfile,
    isUserId,
    peekPublicProfile,
    type PublicProfile,
} from '@/lib/publicProfile'

const HOVER_DELAY_MS = 180

function headlineStats(profile: PublicProfile) {
    const daily = findProfileStreak(profile.streaks, 'daily')
    const hangul = findProfileStreak(profile.streaks, 'hangul')
    return [
        {
            label: 'Daily',
            value: String(daily?.max_streak ?? 0),
        },
        {
            label: 'Hangul',
            value: String(hangul?.max_streak ?? 0),
        },
        {
            label: 'Duels',
            value: winRate(profile.duels.wins, profile.duels.matches),
        },
    ]
}

export default function PlayerProfileLink({
    userId,
    enabled = true,
    nickname,
    avatarUrl,
    children,
    className = '',
    newTab = true,
}: {
    userId?: string | null
    enabled?: boolean
    nickname: string
    avatarUrl?: string | null
    children: ReactNode
    className?: string
    newTab?: boolean
}) {
    const reduce = useReducedMotion()
    const tooltipId = useId()
    const root = useRef<HTMLAnchorElement>(null)
    const timer = useRef<number | null>(null)
    const [mounted, setMounted] = useState(false)
    const [open, setOpen] = useState(false)
    const [coords, setCoords] = useState({ top: 0, left: 0 })
    const [profile, setProfile] = useState<PublicProfile | null>(null)
    const [loading, setLoading] = useState(false)
    const canLink = Boolean(enabled && isUserId(userId))

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        return () => {
            if (timer.current != null) window.clearTimeout(timer.current)
        }
    }, [])

    const place = () => {
        const el = root.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const width = 240
        const left = Math.min(
            Math.max(12, rect.left + rect.width / 2 - width / 2),
            window.innerWidth - width - 12
        )
        const below = rect.bottom + 8
        const top =
            below + 168 > window.innerHeight
                ? Math.max(12, rect.top - 176)
                : below
        setCoords({ top, left })
    }

    const show = () => {
        if (!canLink || !userId) return
        if (timer.current != null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
            place()
            setOpen(true)
            const cached = peekPublicProfile(userId)
            if (cached !== undefined) {
                setProfile(cached)
                setLoading(false)
                return
            }
            setLoading(true)
            void fetchPublicProfile(userId)
                .then((next) => {
                    setProfile(next)
                    setLoading(false)
                })
                .catch(() => {
                    setProfile(null)
                    setLoading(false)
                })
        }, HOVER_DELAY_MS)
    }

    const hide = () => {
        if (timer.current != null) window.clearTimeout(timer.current)
        timer.current = null
        setOpen(false)
    }

    if (!canLink || !userId) {
        return <span className={className}>{children}</span>
    }

    const joined = profile ? formatJoinedDate(profile.created_at) : null
    const stats = profile ? headlineStats(profile) : null

    return (
        <>
            <Link
                ref={root}
                href={`/user/${userId}`}
                target={newTab ? '_blank' : undefined}
                rel={newTab ? 'noopener noreferrer' : undefined}
                aria-describedby={open ? tooltipId : undefined}
                className={`cursor-pointer rounded-md outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-pink-600 ${className}`}
                onMouseEnter={show}
                onMouseLeave={hide}
                onFocus={show}
                onBlur={hide}
            >
                {children}
            </Link>
            {mounted
                ? createPortal(
                      <AnimatePresence>
                          {open ? (
                              <motion.div
                                  id={tooltipId}
                                  role='tooltip'
                                  initial={
                                      reduce
                                          ? { opacity: 0 }
                                          : { opacity: 0, y: 6 }
                                  }
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={
                                      reduce
                                          ? { opacity: 0 }
                                          : { opacity: 0, y: 4 }
                                  }
                                  transition={{
                                      duration: reduce ? 0.12 : 0.16,
                                  }}
                                  className='pointer-events-none fixed z-50 w-60 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg dark:border-zinc-700 dark:bg-zinc-900'
                                  style={{
                                      top: coords.top,
                                      left: coords.left,
                                  }}
                              >
                                  <div className='flex items-center gap-2.5'>
                                      <PlayerAvatar
                                          nickname={
                                              profile?.nickname ?? nickname
                                          }
                                          src={
                                              profile?.avatar_url ?? avatarUrl
                                          }
                                          size={40}
                                          ringClass='border-2 border-zinc-200 dark:border-zinc-600'
                                      />
                                      <div className='min-w-0'>
                                          <p className='truncate text-sm font-bold'>
                                              {profile?.nickname ?? nickname}
                                          </p>
                                          <p className='truncate text-xs text-zinc-500 dark:text-zinc-400'>
                                              {joined
                                                  ? `Joined ${joined}`
                                                  : loading
                                                    ? 'Loading profile…'
                                                    : 'View profile'}
                                          </p>
                                          <AwardList
                                              badges={profile?.badges ?? []}
                                              limit={2}
                                              compact
                                              className='mt-1'
                                          />
                                      </div>
                                  </div>
                                  <div className='mt-3 grid grid-cols-3 gap-2 text-center'>
                                      {(stats ??
                                          [
                                              { label: 'Daily', value: '…' },
                                              { label: 'Hangul', value: '…' },
                                              { label: 'Duels', value: '…' },
                                          ]
                                      ).map((item) => (
                                          <div key={item.label}>
                                              <p className='text-sm font-bold tabular-nums'>
                                                  {item.value}
                                              </p>
                                              <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                                                  {item.label}
                                              </p>
                                          </div>
                                      ))}
                                  </div>
                              </motion.div>
                          ) : null}
                      </AnimatePresence>,
                      document.body
                  )
                : null}
        </>
    )
}
