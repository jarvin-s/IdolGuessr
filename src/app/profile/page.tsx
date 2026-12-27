'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useAuth } from '@/components/auth/AuthProvider'
import SignInButton from '@/components/auth/SignInButton'
import AwardList from '@/components/profile/AwardList'
import ProfileStatsBoard, {
    ProfileCardSkeleton,
    type ProfileLoad,
    type ProfileDuelStats,
    type ProfilePartyStats,
} from '@/components/profile/ProfileStatsBoard'
import { parsePlayerAwards } from '@/lib/playerAwards'
import { useNicknameCheck } from '@/hooks/useNicknameCheck'
import {
    AVATAR_ACCEPT,
    AVATAR_MAX_BYTES,
    avatarBytesMatch,
    avatarKind,
} from '@/lib/avatarFile'
import { fetchDuelLeaderboard, fetchMyPartyStats } from '@/lib/duels/api'
import {
    getRanked,
    getStreaks,
    refreshOverview,
    saveNickname,
    subscribePlayer,
    type StreakRow,
} from '@/lib/player'
import { formatJoinedDate } from '@/lib/profileStats'
import type { RankedStats } from '@/lib/ranked/types'
import {
    isImageMode,
    isInfiniteDifficulty,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'

const NICKNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

function nicknameAvailableAt(
    changedAt: string | null | undefined
): Date | null {
    if (!changedAt) return null
    const changed = new Date(changedAt)
    if (Number.isNaN(changed.getTime())) return null
    return new Date(changed.getTime() + NICKNAME_COOLDOWN_MS)
}

export default function ProfilePage() {
    const { profile, isGuest, signOut, ready } = useAuth()
    const [streaks, setStreaks] = useState<StreakRow[]>(() => getStreaks())
    const [ranked, setRanked] = useState<RankedStats | null>(() => getRanked())
    const [difficulty, setDifficulty] = useState<InfiniteDifficulty>('normal')
    const [imageMode, setImageMode] = useState<ImageMode>('pixelated')
    const [duel, setDuel] = useState<ProfileLoad<ProfileDuelStats>>({
        status: 'loading',
    })
    const [party, setParty] = useState<ProfileLoad<ProfilePartyStats>>({
        status: 'loading',
    })
    const [nickname, setNickname] = useState(profile?.nickname ?? '')
    const [message, setMessage] = useState('')
    const [saving, setSaving] = useState(false)
    const [nicknameOpen, setNicknameOpen] = useState(false)
    const [avatarUploading, setAvatarUploading] = useState(false)
    const [avatarError, setAvatarError] = useState('')
    const avatarInput = useRef<HTMLInputElement>(null)
    const seededFilters = useRef(false)
    const nicknameCheck = useNicknameCheck(nickname)

    useEffect(() => {
        const sync = () => {
            setStreaks(getStreaks())
            setRanked(getRanked())
        }
        sync()
        return subscribePlayer(sync)
    }, [])

    useEffect(() => {
        setNickname(profile?.nickname ?? '')
    }, [profile?.nickname])

    useEffect(() => {
        if (!profile || seededFilters.current) return
        seededFilters.current = true
        if (isInfiniteDifficulty(profile.difficulty))
            setDifficulty(profile.difficulty)
        if (isImageMode(profile.image_mode)) setImageMode(profile.image_mode)
    }, [profile])

    useEffect(() => {
        if (!ready) return
        let cancelled = false
        setDuel({ status: 'loading' })
        void fetchDuelLeaderboard(1, 0)
            .then((data) => {
                if (!cancelled)
                    setDuel({
                        status: 'ready',
                        data: data.me
                            ? {
                                  wins: data.me.wins,
                                  losses: data.me.losses,
                                  matches: data.me.matches,
                                  win_rate: data.me.win_rate,
                              }
                            : null,
                    })
            })
            .catch(() => {
                if (!cancelled) setDuel({ status: 'error' })
            })
        return () => {
            cancelled = true
        }
    }, [ready, profile?.id])

    useEffect(() => {
        if (!ready) return
        let cancelled = false
        setParty({ status: 'loading' })
        void fetchMyPartyStats()
            .then((stats) => {
                if (!cancelled) setParty({ status: 'ready', data: stats })
            })
            .catch(() => {
                if (!cancelled) setParty({ status: 'error' })
            })
        return () => {
            cancelled = true
        }
    }, [ready, profile?.id])

    const availableAt = nicknameAvailableAt(profile?.nickname_changed_at)
    const nicknameLocked =
        availableAt !== null && availableAt.getTime() > Date.now()
    const displayName = profile?.nickname?.trim() || 'Guest'
    const joined =
        !isGuest && ready ? formatJoinedDate(profile?.created_at) : null

    const uploadAvatar = async (file: File) => {
        setAvatarError('')
        const kind = avatarKind(file.name, file.type)
        if (!kind || file.size > AVATAR_MAX_BYTES) {
            setAvatarError(
                file.size > AVATAR_MAX_BYTES
                    ? 'That photo is over 2 MB.'
                    : 'Use a JPG, PNG, or WebP.'
            )
            return
        }
        const bytes = new Uint8Array(await file.arrayBuffer())
        if (!avatarBytesMatch(kind.ext, bytes)) {
            setAvatarError('Use a JPG, PNG, or WebP.')
            return
        }
        setAvatarUploading(true)
        try {
            const body = new FormData()
            body.append('file', file)
            const response = await fetch('/api/profile/avatar', {
                method: 'POST',
                body,
            })
            const payload = (await response.json().catch(() => null)) as {
                error?: string
            } | null
            if (!response.ok) {
                const code = payload?.error ?? ''
                setAvatarError(
                    code === 'file_too_large'
                        ? 'That photo is over 2 MB.'
                        : code === 'unsupported_type' || code === 'file_missing'
                          ? 'Use a JPG, PNG, or WebP.'
                          : "Couldn't upload that photo."
                )
                return
            }
            await refreshOverview()
        } catch {
            setAvatarError("Couldn't upload that photo.")
        } finally {
            setAvatarUploading(false)
        }
    }

    const save = async () => {
        if (nicknameLocked) return
        setSaving(true)
        setMessage('')
        try {
            await saveNickname(nickname.trim())
            setMessage('Nickname saved.')
        } catch (error) {
            const text =
                error instanceof Error
                    ? error.message
                    : 'Could not save that nickname.'
            setMessage(text.replaceAll('_', ' '))
        } finally {
            setSaving(false)
        }
    }

    return (
        <main className='mx-auto min-h-screen max-w-[960px] px-3.5 py-10 sm:px-7'>
            <Link
                href='/'
                className='inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-full bg-gray-200 px-3 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                aria-label='Back to the game'
            >
                <svg
                    className='h-4 w-4 text-gray-600 dark:text-zinc-400'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                >
                    <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M10 19l-7-7m0 0l7-7m-7 7h18'
                    />
                </svg>
                <span className='text-sm text-gray-600 dark:text-zinc-400'>
                    Back to the game
                </span>
            </Link>

            {!ready ? (
                <div className='mt-6 space-y-3'>
                    <div className='mx-auto size-28 animate-pulse rounded-full bg-gray-200 dark:bg-zinc-800' />
                    <div className='mx-auto h-9 w-40 animate-pulse rounded bg-gray-200 dark:bg-zinc-800' />
                    {Array.from({ length: 5 }, (_, index) => (
                        <ProfileCardSkeleton key={index} />
                    ))}
                </div>
            ) : (
                <>
                    <div className='mt-6'>
                        <div className='mx-auto flex size-28 items-center justify-center overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800'>
                            {profile?.avatar_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={profile.avatar_url}
                                    alt={displayName}
                                    className='size-full rounded-full object-cover'
                                />
                            ) : (
                                <Image
                                    src='/icons/person.svg'
                                    alt={displayName}
                                    width={48}
                                    height={48}
                                    className='size-12 dark:invert'
                                />
                            )}
                        </div>
                        <div className='mt-3 text-center'>
                            <input
                                ref={avatarInput}
                                type='file'
                                accept={AVATAR_ACCEPT}
                                className='sr-only'
                                onChange={(event) => {
                                    const file = event.target.files?.[0]
                                    event.target.value = ''
                                    if (file) void uploadAvatar(file)
                                }}
                            />
                            <button
                                type='button'
                                disabled={avatarUploading}
                                onClick={() => avatarInput.current?.click()}
                                className='cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium text-pink-600 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-zinc-800'
                            >
                                {avatarUploading ? 'Uploading...' : 'Change photo'}
                            </button>
                            <p className='mt-1 text-xs text-gray-500 dark:text-zinc-400'>
                                JPG, PNG, or WebP. Max 2 MB.
                            </p>
                            {avatarError ? (
                                <p className='mt-2 text-sm text-red-600 dark:text-red-400'>
                                    {avatarError}
                                </p>
                            ) : null}
                        </div>
                        <div className='mt-4 flex items-center justify-center gap-2'>
                            <h1 className='min-w-0 truncate text-3xl font-bold'>
                                {displayName}
                            </h1>
                            {!isGuest ? (
                                <button
                                    type='button'
                                    aria-expanded={nicknameOpen}
                                    aria-controls='nickname-editor'
                                    onClick={() =>
                                        setNicknameOpen((open) => !open)
                                    }
                                    className={`inline-flex h-10 shrink-0 cursor-pointer items-center rounded-full px-3 text-sm font-medium transition-colors ${
                                        nicknameOpen
                                            ? 'bg-gray-200 text-pink-900 dark:bg-zinc-800'
                                            : 'text-pink-600 hover:bg-gray-200 dark:hover:bg-zinc-800'
                                    }`}
                                >
                                    Change nickname
                                </button>
                            ) : null}
                        </div>
                        <AwardList
                            badges={parsePlayerAwards(profile?.badges)}
                            className='mt-2 justify-center'
                        />
                        {joined ? (
                            <p className='mt-1 text-center text-sm text-gray-500 dark:text-zinc-400'>
                                Joined {joined}
                            </p>
                        ) : null}
                        {nicknameOpen && !isGuest ? (
                            <div id='nickname-editor' className='mt-3'>
                                <label
                                    className='text-sm text-gray-600 dark:text-zinc-400'
                                    htmlFor='nickname'
                                >
                                    Nickname
                                </label>
                                <div className='mt-2 flex gap-2'>
                                    <input
                                        id='nickname'
                                        value={nickname}
                                        onChange={(event) =>
                                            setNickname(event.target.value)
                                        }
                                        onFocus={nicknameCheck.arm}
                                        maxLength={20}
                                        disabled={nicknameLocked}
                                        className='min-h-10 flex-1 rounded-lg border border-gray-300 px-3 py-2 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500 dark:border-zinc-700 dark:bg-zinc-900 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500'
                                    />
                                    <button
                                        type='button'
                                        disabled={
                                            saving ||
                                            nicknameLocked ||
                                            nicknameCheck.blocked ||
                                            nicknameCheck.checking
                                        }
                                        onClick={() => void save()}
                                        className='min-h-10 cursor-pointer rounded-lg bg-black px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-black'
                                    >
                                        Save
                                    </button>
                                </div>
                                <p className='mt-2 text-xs text-gray-500 dark:text-zinc-400'>
                                    {nicknameLocked && availableAt
                                        ? `You can change it again on ${availableAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                                        : '3–20 letters, numbers, or underscores. You can change it once every 7 days.'}
                                </p>
                                {nicknameCheck.blocked ? (
                                    <p className='mt-2 text-sm text-red-600 dark:text-red-400'>
                                        That nickname isn&apos;t allowed.
                                    </p>
                                ) : message ? (
                                    <p className='mt-2 text-sm'>{message}</p>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    {isGuest ? (
                        <div className='mt-6 rounded-lg border border-gray-200 p-4 dark:border-zinc-700'>
                            <p className='text-sm text-gray-600 dark:text-zinc-400'>
                                You are playing as a guest. Sign in to keep your
                                progress and choose a nickname.
                            </p>
                            <div className='mt-3'>
                                <SignInButton className='min-h-10' />
                            </div>
                        </div>
                    ) : null}

                    <ProfileStatsBoard
                        streaks={streaks}
                        ranked={ranked}
                        duel={duel}
                        party={party}
                        defaultDifficulty={difficulty}
                        defaultImageMode={imageMode}
                    />

                    <section className='mt-8 space-y-3' aria-label='Account'>
                        <div className='flex gap-2'>
                            <Link
                                href='/leaderboard'
                                className='inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-gray-200 px-4 py-2 text-sm font-medium transition-colors hover:bg-gray-50 dark:border-zinc-700 dark:hover:bg-zinc-800'
                            >
                                <Image
                                    src='/icons/stats.svg'
                                    alt='Leaderboard'
                                    width={16}
                                    height={16}
                                    className='dark:invert'
                                />
                                Leaderboard
                            </Link>
                            {!isGuest ? (
                                <button
                                    type='button'
                                    onClick={() => void signOut()}
                                    className='inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-gray-200 px-4 py-2 text-sm font-medium transition-colors hover:bg-gray-50 dark:border-zinc-700 dark:hover:bg-zinc-800'
                                >
                                    <Image
                                        src='/icons/logout.svg'
                                        alt='Sign out'
                                        width={16}
                                        height={16}
                                        className='h-4 w-4 dark:invert'
                                    />
                                    Sign out
                                </button>
                            ) : null}
                        </div>
                    </section>
                </>
            )}
        </main>
    )
}
