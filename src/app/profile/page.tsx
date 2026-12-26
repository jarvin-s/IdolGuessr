'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useAuth } from '@/components/auth/AuthProvider'
import SignInButton from '@/components/auth/SignInButton'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import ClassicIcon from '@/components/icons/ClassicIcon'
import FireIcon from '@/components/icons/FireIcon'
import HangulIcon from '@/components/icons/HangulIcon'
import EncoreIcon from '@/components/icons/EncoreIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import ModeCard from '@/components/profile/ModeCard'
import type { StatItem } from '@/components/profile/StatGrid'
import RankBadge from '@/components/ranked/RankBadge'
import BetaTag from '@/components/ui/BetaTag'
import { useNicknameCheck } from '@/hooks/useNicknameCheck'
import {
    AVATAR_ACCEPT,
    AVATAR_MAX_BYTES,
    avatarBytesMatch,
    avatarKind,
} from '@/lib/avatarFile'
import { fetchDuelLeaderboard, fetchMyPartyStats } from '@/lib/duels/api'
import type { DuelLeaderboardMe } from '@/lib/duels/types'
import {
    getRanked,
    getStreaks,
    refreshOverview,
    saveNickname,
    subscribePlayer,
    type StreakRow,
} from '@/lib/player'
import {
    averageGuesses,
    countOrDash,
    distributionAverage,
    findProfileStreak,
    formatJoinedDate,
    fractionWinRate,
    winRate,
} from '@/lib/profileStats'
import { formatWinRate, placementLabel } from '@/lib/ranked/format'
import type { RankedStats } from '@/lib/ranked/types'
import {
    DIFFICULTIES,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    isImageMode,
    isInfiniteDifficulty,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'

const NICKNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const LOADING = '…'

const VISUAL_MODES: DropdownOption<'daily' | 'infinite'>[] = [
    { value: 'daily', label: 'Daily' },
    { value: 'infinite', label: 'Infinite' },
]

const CLASSIC_MODES: DropdownOption<'daily' | 'infinite'>[] = [
    { value: 'daily', label: 'Daily' },
    { value: 'infinite', label: 'Infinite' },
]

const DUEL_BOARDS: DropdownOption<'unranked' | 'ranked'>[] = [
    { value: 'unranked', label: 'Unranked' },
    { value: 'ranked', label: 'Ranked' },
]

const DIFFICULTY_OPTIONS: DropdownOption<InfiniteDifficulty>[] =
    DIFFICULTIES.map((value) => ({
        value,
        label: DIFFICULTY_LABELS[value],
    }))

const IMAGE_OPTIONS: DropdownOption<ImageMode>[] = (
    Object.keys(IMAGE_MODE_LABELS) as ImageMode[]
).map((value) => ({
    value,
    label: IMAGE_MODE_LABELS[value],
}))

type PartyStats = {
    wins: number
    losses: number
    games: number
    win_rate: number
}

type DuelLoad =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; me: DuelLeaderboardMe | null }

type PartyLoad =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; stats: PartyStats | null }

function nicknameAvailableAt(
    changedAt: string | null | undefined
): Date | null {
    if (!changedAt) return null
    const changed = new Date(changedAt)
    if (Number.isNaN(changed.getTime())) return null
    return new Date(changed.getTime() + NICKNAME_COOLDOWN_MS)
}

function CurrentStreakLabel() {
    return (
        <span className='inline-flex items-center justify-center gap-1'>
            <FireIcon size={12} />
            Current streak
        </span>
    )
}

function ImportedNote({ value }: { value: number }) {
    return (
        <p className='mt-3 min-h-4 text-center text-xs text-gray-500 dark:text-zinc-400'>
            {value > 0 ? `Imported best ${value}` : '\u00a0'}
        </p>
    )
}

function GuessDistribution({
    distribution,
}: {
    distribution: Record<string, number> | null | undefined
}) {
    return (
        <div>
            <p className='text-xs font-medium text-gray-500 dark:text-zinc-400'>
                Guesses
            </p>
            <ul className='mt-2 grid grid-cols-6 gap-2 text-center text-sm'>
                {[1, 2, 3, 4, 5, 6].map((count) => (
                    <li
                        key={count}
                        className='rounded bg-gray-100 py-2 dark:bg-zinc-800'
                    >
                        <div className='font-bold tabular-nums'>
                            {distribution?.[String(count)] ?? 0}
                        </div>
                        <div className='text-xs text-gray-500 dark:text-zinc-400'>
                            {count}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    )
}

function CardSkeleton() {
    return (
        <div className='h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-50 dark:border-zinc-700 dark:bg-zinc-900/60' />
    )
}

function stat(id: string, value: string, label: ReactNode): StatItem {
    return { id, value, label }
}

function streakStats(
    row: StreakRow | null,
    fields: Array<'current' | 'best'>
): StatItem[] {
    return fields.map((field) =>
        field === 'current'
            ? stat(
                  'current',
                  String(row?.current_streak ?? 0),
                  <CurrentStreakLabel />
              )
            : stat('best', String(row?.max_streak ?? 0), 'Best streak')
    )
}

function RankedBox({ ranked }: { ranked: RankedStats | null }) {
    const rating = ranked?.rating ?? null
    const gamesPlayed = ranked?.games_played ?? 0
    const record = `${ranked?.wins ?? 0}–${ranked?.losses ?? 0}`

    return (
        <div className='flex items-center gap-3 rounded-lg bg-gray-100 p-3 dark:bg-zinc-950/60'>
            <div className='shrink-0'>
                {rating != null ? (
                    <RankBadge rating={rating} size='lg' />
                ) : (
                    <BetaTag />
                )}
            </div>
            <div className='min-w-0 flex-1 text-right'>
                <p className='flex items-center justify-end gap-2 truncate text-lg font-bold tabular-nums'>
                    <span className='truncate'>
                        {rating != null ? rating : placementLabel(gamesPlayed)}
                    </span>
                    {rating != null ? <BetaTag /> : null}
                </p>
                <p className='mt-0.5 text-xs font-medium text-gray-600 tabular-nums dark:text-zinc-300'>
                    {record}
                </p>
            </div>
        </div>
    )
}

export default function ProfilePage() {
    const { profile, isGuest, signOut, ready } = useAuth()
    const [streaks, setStreaks] = useState<StreakRow[]>(() => getStreaks())
    const [ranked, setRanked] = useState<RankedStats | null>(() => getRanked())
    const [visualMode, setVisualMode] = useState<'daily' | 'infinite'>('daily')
    const [difficulty, setDifficulty] = useState<InfiniteDifficulty>('normal')
    const [imageMode, setImageMode] = useState<ImageMode>('pixelated')
    const [encoreMode, setEncoreMode] = useState<'daily' | 'infinite'>('daily')
    const [classicMode, setClassicMode] = useState<'daily' | 'infinite'>(
        'daily'
    )
    const [board, setBoard] = useState<'unranked' | 'ranked'>('unranked')
    const [duel, setDuel] = useState<DuelLoad>({ status: 'loading' })
    const [party, setParty] = useState<PartyLoad>({ status: 'loading' })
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
                if (!cancelled) setDuel({ status: 'ready', me: data.me })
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
                if (!cancelled) setParty({ status: 'ready', stats })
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

    const daily = findProfileStreak(streaks, 'daily')
    const infinite = findProfileStreak(
        streaks,
        'infinite',
        difficulty,
        imageMode
    )
    const classic = findProfileStreak(streaks, 'classic', classicMode)
    const song = findProfileStreak(streaks, 'encore', encoreMode)
    const hangul = findProfileStreak(streaks, 'hangul')
    const visualRow = visualMode === 'daily' ? daily : infinite
    const duelMe = duel.status === 'ready' ? duel.me : null
    const duelMatches = duelMe?.matches ?? 0
    const partyStats = party.status === 'ready' ? party.stats : null
    const partyGames = partyStats?.games ?? 0
    const rankedGames = ranked?.games_played ?? 0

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
                        <CardSkeleton key={index} />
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

                    <div className='mt-6 space-y-3'>
                        <ModeCard
                            title='Visual'
                            icon={<MaskIcon src='/icons/image.svg' size={28} />}
                            controls={
                                <>
                                    <Dropdown
                                        size='sm'
                                        hideLabel
                                        label='Mode'
                                        options={VISUAL_MODES}
                                        value={visualMode}
                                        onChange={setVisualMode}
                                    />
                                    {visualMode === 'infinite' ? (
                                        <>
                                            <Dropdown
                                                size='sm'
                                                hideLabel
                                                label='Difficulty'
                                                options={DIFFICULTY_OPTIONS}
                                                value={difficulty}
                                                onChange={setDifficulty}
                                            />
                                            <Dropdown
                                                size='sm'
                                                hideLabel
                                                label='Image'
                                                options={IMAGE_OPTIONS}
                                                value={imageMode}
                                                onChange={setImageMode}
                                            />
                                        </>
                                    ) : null}
                                </>
                            }
                            stats={
                                visualMode === 'daily'
                                    ? [
                                          stat(
                                              'games',
                                              String(daily?.total_games ?? 0),
                                              'Games'
                                          ),
                                          stat(
                                              'rate',
                                              winRate(
                                                  daily?.total_wins ?? 0,
                                                  daily?.total_games ?? 0
                                              ),
                                              'Win rate'
                                          ),
                                          stat(
                                              'avg',
                                              distributionAverage(
                                                  daily?.guess_distribution
                                              ),
                                              'Avg. guesses'
                                          ),
                                      ]
                                    : [
                                          stat(
                                              'rounds',
                                              String(
                                                  infinite?.total_games ?? 0
                                              ),
                                              'Rounds'
                                          ),
                                          stat(
                                              'rate',
                                              winRate(
                                                  infinite?.total_wins ?? 0,
                                                  infinite?.total_games ?? 0
                                              ),
                                              'Win rate'
                                          ),
                                          stat(
                                              'best',
                                              String(infinite?.max_streak ?? 0),
                                              'Best streak'
                                          ),
                                      ]
                            }
                            streaks={streakStats(
                                visualRow,
                                visualMode === 'daily'
                                    ? ['current', 'best']
                                    : ['current']
                            )}
                            note={
                                <ImportedNote
                                    value={visualRow?.imported_max_streak ?? 0}
                                />
                            }
                            status={
                                (visualRow?.total_games ?? 0) > 0
                                    ? null
                                    : 'No games yet'
                            }
                            footer={
                                visualMode === 'daily' ? (
                                    <GuessDistribution
                                        distribution={daily?.guess_distribution}
                                    />
                                ) : null
                            }
                        />

                        <ModeCard
                            title='Classic'
                            icon={<ClassicIcon size={28} />}
                            controls={
                                <Dropdown
                                    size='sm'
                                    hideLabel
                                    label='Mode'
                                    options={CLASSIC_MODES}
                                    value={classicMode}
                                    onChange={setClassicMode}
                                />
                            }
                            stats={[
                                stat(
                                    'games',
                                    String(classic?.total_games ?? 0),
                                    'Games'
                                ),
                                stat(
                                    'rate',
                                    winRate(
                                        classic?.total_wins ?? 0,
                                        classic?.total_games ?? 0
                                    ),
                                    'Win rate'
                                ),
                                stat(
                                    'avg',
                                    averageGuesses(
                                        classic
                                            ? {
                                                  mode: 'classic',
                                                  total_wins:
                                                      classic.total_wins,
                                                  win_guesses:
                                                      classic.win_guesses,
                                              }
                                            : null
                                    ),
                                    'Avg. guesses'
                                ),
                            ]}
                            streaks={streakStats(classic, ['current', 'best'])}
                            note={
                                <ImportedNote
                                    value={classic?.imported_max_streak ?? 0}
                                />
                            }
                            status={
                                (classic?.total_games ?? 0) > 0
                                    ? null
                                    : 'No games yet'
                            }
                        />

                        <ModeCard
                            title='Encore'
                            icon={<EncoreIcon size={28} />}
                            controls={
                                <Dropdown
                                    size='sm'
                                    hideLabel
                                    label='Mode'
                                    options={CLASSIC_MODES}
                                    value={encoreMode}
                                    onChange={setEncoreMode}
                                />
                            }
                            stats={[
                                stat(
                                    'games',
                                    String(song?.total_games ?? 0),
                                    'Games'
                                ),
                                stat(
                                    'rate',
                                    winRate(
                                        song?.total_wins ?? 0,
                                        song?.total_games ?? 0
                                    ),
                                    'Win rate'
                                ),
                                stat(
                                    'avg',
                                    encoreMode === 'daily'
                                        ? distributionAverage(
                                              song?.guess_distribution,
                                              5
                                          )
                                        : averageGuesses(
                                              song
                                                  ? {
                                                        mode: 'encore',
                                                        total_wins:
                                                            song.total_wins,
                                                        win_guesses:
                                                            song.win_guesses,
                                                    }
                                                  : null
                                          ),
                                    'Average clip'
                                ),
                            ]}
                            streaks={streakStats(song, ['current', 'best'])}
                            status={
                                (song?.total_games ?? 0) > 0
                                    ? null
                                    : 'No games yet'
                            }
                        />

                        <ModeCard
                            title='Hangul'
                            icon={<HangulIcon size={28} />}
                            stats={[
                                stat(
                                    'rounds',
                                    String(hangul?.total_games ?? 0),
                                    'Rounds'
                                ),
                                stat(
                                    'rate',
                                    winRate(
                                        hangul?.total_wins ?? 0,
                                        hangul?.total_games ?? 0
                                    ),
                                    'Win rate'
                                ),
                                stat(
                                    'best',
                                    String(hangul?.max_streak ?? 0),
                                    'Best streak'
                                ),
                            ]}
                            streaks={streakStats(hangul, ['current'])}
                            note={
                                <ImportedNote
                                    value={hangul?.imported_max_streak ?? 0}
                                />
                            }
                            status={
                                (hangul?.total_games ?? 0) > 0
                                    ? null
                                    : 'No games yet'
                            }
                        />

                        <ModeCard
                            title='Duels'
                            icon={<MaskIcon src='/icons/duel.svg' size={28} />}
                            controls={
                                <Dropdown
                                    size='sm'
                                    hideLabel
                                    label='Board'
                                    options={DUEL_BOARDS}
                                    value={board}
                                    onChange={setBoard}
                                />
                            }
                            stats={
                                board === 'unranked'
                                    ? [
                                          stat(
                                              'games',
                                              duel.status === 'loading'
                                                  ? LOADING
                                                  : duel.status === 'error'
                                                    ? '–'
                                                    : String(duelMatches),
                                              'Games'
                                          ),
                                          stat(
                                              'wins',
                                              duel.status === 'loading'
                                                  ? LOADING
                                                  : duel.status === 'error'
                                                    ? '–'
                                                    : String(duelMe?.wins ?? 0),
                                              'Wins'
                                          ),
                                          stat(
                                              'rate',
                                              duel.status === 'loading'
                                                  ? LOADING
                                                  : duel.status === 'error'
                                                    ? '–'
                                                    : fractionWinRate(
                                                          duelMe?.win_rate ?? 0,
                                                          duelMatches
                                                      ),
                                              'Win rate'
                                          ),
                                      ]
                                    : [
                                          stat(
                                              'games',
                                              String(rankedGames),
                                              'Games'
                                          ),
                                          stat(
                                              'wins',
                                              String(ranked?.wins ?? 0),
                                              'Wins'
                                          ),
                                          stat(
                                              'rate',
                                              formatWinRate(
                                                  ranked?.wins ?? 0,
                                                  ranked?.losses ?? 0
                                              ),
                                              'Win rate'
                                          ),
                                      ]
                            }
                            status={
                                board === 'unranked'
                                    ? duel.status === 'error'
                                        ? "Couldn't load these stats."
                                        : duel.status === 'ready' &&
                                            duelMatches <= 0
                                          ? 'No games yet'
                                          : null
                                    : rankedGames <= 0
                                      ? 'No games yet'
                                      : null
                            }
                            footer={
                                board === 'ranked' ? (
                                    <RankedBox ranked={ranked} />
                                ) : null
                            }
                        />

                        <ModeCard
                            title='Party'
                            icon={
                                <MaskIcon src='/icons/people.svg' size={28} />
                            }
                            stats={[
                                stat(
                                    'games',
                                    party.status === 'loading'
                                        ? LOADING
                                        : countOrDash(partyGames, partyGames),
                                    'Games'
                                ),
                                stat(
                                    'wins',
                                    party.status === 'loading'
                                        ? LOADING
                                        : countOrDash(
                                              partyStats?.wins ?? 0,
                                              partyGames
                                          ),
                                    'Wins'
                                ),
                                stat(
                                    'rate',
                                    party.status === 'loading'
                                        ? LOADING
                                        : fractionWinRate(
                                              partyStats?.win_rate ?? 0,
                                              partyGames
                                          ),
                                    'Win rate'
                                ),
                            ]}
                            status={
                                party.status === 'error'
                                    ? "Couldn't load these stats."
                                    : party.status === 'ready' &&
                                        partyGames <= 0
                                      ? 'No games yet'
                                      : undefined
                            }
                        />
                    </div>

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
