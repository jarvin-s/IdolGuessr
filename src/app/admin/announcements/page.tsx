'use client'

import { useCallback, useEffect, useState } from 'react'
import localFont from 'next/font/local'
import {
    adminActivateAnnouncement,
    adminClearAnnouncement,
    adminListAnnouncements,
    adminPublishAnnouncement,
    adminSearchPlayers,
    supabase,
    type AdminPlayerSearchHit,
    type Announcement,
} from '@/lib/supabase'
import { randomId } from '@/utils/randomId'

const DURATION_OPTIONS: {
    value: string
    label: string
    seconds: number | null
}[] = [
    { value: '5', label: '5 seconds', seconds: 5 },
    { value: '10', label: '10 seconds', seconds: 10 },
    { value: '30', label: '30 seconds', seconds: 30 },
    { value: '60', label: '60 seconds', seconds: 60 },
    { value: 'until-closed', label: 'Until closed', seconds: null },
]

const MAX_MESSAGE_LENGTH = 280
const USER_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const proximaNovaBold = localFont({
    src: '../../../../public/fonts/proximanova_bold.otf',
})

function formatDuration(seconds: number | null): string {
    if (seconds == null) return 'Until closed'
    return `${seconds} seconds`
}

function playerLabel(player: AdminPlayerSearchHit): string {
    return player.nickname?.trim() || 'Guest'
}

function audienceLabel(
    targetUserId: string | null,
    players: Record<string, AdminPlayerSearchHit>
): string {
    if (!targetUserId) return 'Everyone'
    const player = players[targetUserId]
    if (player?.nickname) return `Only ${player.nickname}`
    return 'Only one user'
}

export default function AdminAnnouncementsPage() {
    const [message, setMessage] = useState('')
    const [duration, setDuration] = useState('until-closed')
    const [audience, setAudience] = useState<'everyone' | 'user'>('everyone')
    const [playerQuery, setPlayerQuery] = useState('')
    const [playerResults, setPlayerResults] = useState<AdminPlayerSearchHit[]>(
        []
    )
    const [selectedPlayer, setSelectedPlayer] =
        useState<AdminPlayerSearchHit | null>(null)
    const [playerLookup, setPlayerLookup] = useState<
        Record<string, AdminPlayerSearchHit>
    >({})
    const [isSearching, setIsSearching] = useState(false)
    const [searchError, setSearchError] = useState<string | null>(null)
    const [announcements, setAnnouncements] = useState<Announcement[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isPublishing, setIsPublishing] = useState(false)
    const [isClearing, setIsClearing] = useState(false)
    const [pendingId, setPendingId] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    const rememberPlayers = useCallback((players: AdminPlayerSearchHit[]) => {
        if (players.length === 0) return
        setPlayerLookup((current) => {
            const next = { ...current }
            for (const player of players) next[player.id] = player
            return next
        })
    }, [])

    const loadAnnouncements = useCallback(async () => {
        try {
            const rows = await adminListAnnouncements()
            setAnnouncements(rows)
            setError(null)
            const missingIds = [
                ...new Set(
                    rows
                        .map((row) => row.target_user_id)
                        .filter((id): id is string => Boolean(id))
                ),
            ]
            if (missingIds.length === 0) return
            const found = await Promise.all(
                missingIds.map((id) =>
                    adminSearchPlayers(id).catch(() => [] as AdminPlayerSearchHit[])
                )
            )
            rememberPlayers(found.flat())
        } catch (err) {
            console.error('Error loading announcements:', err)
            setError('Could not load announcements.')
        } finally {
            setIsLoading(false)
        }
    }, [rememberPlayers])

    useEffect(() => {
        loadAnnouncements()
        const channel = supabase
            .channel(`admin-announcements-${randomId()}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'announcements' },
                () => {
                    loadAnnouncements()
                }
            )
            .subscribe()
        return () => {
            void supabase.removeChannel(channel)
        }
    }, [loadAnnouncements])

    useEffect(() => {
        if (audience !== 'user' || selectedPlayer) {
            setPlayerResults([])
            setIsSearching(false)
            setSearchError(null)
            return
        }
        const query = playerQuery.trim()
        if (!query) {
            setPlayerResults([])
            setIsSearching(false)
            setSearchError(null)
            return
        }
        if (query.length < 2 && !USER_ID_PATTERN.test(query)) {
            setPlayerResults([])
            setIsSearching(false)
            setSearchError(null)
            return
        }

        let cancelled = false
        setIsSearching(true)
        const timer = window.setTimeout(() => {
            adminSearchPlayers(query)
                .then((rows) => {
                    if (cancelled) return
                    setPlayerResults(rows)
                    rememberPlayers(rows)
                    setSearchError(
                        rows.length === 0 ? 'No player matched that search.' : null
                    )
                })
                .catch((err) => {
                    console.error('Error searching players:', err)
                    if (!cancelled) {
                        setPlayerResults([])
                        setSearchError('Could not search players.')
                    }
                })
                .finally(() => {
                    if (!cancelled) setIsSearching(false)
                })
        }, 200)

        return () => {
            cancelled = true
            window.clearTimeout(timer)
        }
    }, [audience, playerQuery, rememberPlayers, selectedPlayer])

    const active = announcements.find((item) => item.is_active) ?? null
    const trimmed = message.trim()
    const selectedDuration =
        DURATION_OPTIONS.find((option) => option.value === duration) ??
        DURATION_OPTIONS[4]
    const canPublish =
        trimmed.length > 0 &&
        (audience === 'everyone' || selectedPlayer !== null)

    const publish = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!canPublish || trimmed.length > MAX_MESSAGE_LENGTH) return
        setIsPublishing(true)
        setError(null)
        try {
            await adminPublishAnnouncement(
                trimmed,
                selectedDuration.seconds,
                audience === 'user' ? selectedPlayer?.id ?? null : null
            )
            setMessage('')
            setAudience('everyone')
            setSelectedPlayer(null)
            setPlayerQuery('')
            setPlayerResults([])
            await loadAnnouncements()
        } catch (err) {
            console.error('Error publishing announcement:', err)
            setError('Could not publish this announcement.')
        } finally {
            setIsPublishing(false)
        }
    }

    const clearActive = async () => {
        setIsClearing(true)
        setError(null)
        try {
            await adminClearAnnouncement()
            await loadAnnouncements()
        } catch (err) {
            console.error('Error clearing announcement:', err)
            setError('Could not clear the announcement.')
        } finally {
            setIsClearing(false)
        }
    }

    const republish = async (id: string) => {
        setPendingId(id)
        setError(null)
        try {
            await adminActivateAnnouncement(id)
            await loadAnnouncements()
        } catch (err) {
            console.error('Error republishing announcement:', err)
            setError('Could not publish this announcement again.')
        } finally {
            setPendingId(null)
        }
    }

    return (
        <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
            <div>
                <h1 className={`${proximaNovaBold.className} text-2xl uppercase`}>
                    Announcements
                </h1>
                <p className='mt-1 text-sm text-zinc-500'>
                    Publish a live message to everyone, or to one player.
                </p>
            </div>
            <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'>
            <form
                onSubmit={publish}
                className='space-y-4 rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'
            >
                <label className='block'>
                    <span className='mb-2 block text-sm text-gray-600 dark:text-zinc-400'>
                        Message
                    </span>
                    <textarea
                        value={message}
                        onChange={(event) =>
                            setMessage(
                                event.target.value.slice(0, MAX_MESSAGE_LENGTH)
                            )
                        }
                        rows={5}
                        placeholder='Write a short update for people currently on the site'
                        className='w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base focus:border-transparent focus:ring-2 focus:ring-black focus:outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:focus:ring-zinc-300'
                    />
                    <span className='mt-1 block text-right text-xs text-gray-500 dark:text-zinc-400'>
                        {message.length}/{MAX_MESSAGE_LENGTH}
                    </span>
                </label>
                <label className='block'>
                    <span className='mb-2 block text-sm text-gray-600 dark:text-zinc-400'>
                        Show for
                    </span>
                    <select
                        value={duration}
                        onChange={(event) => setDuration(event.target.value)}
                        className='w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base dark:border-zinc-600 dark:bg-zinc-800'
                    >
                        {DURATION_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </label>
                <fieldset>
                    <legend className='mb-2 text-sm text-gray-600 dark:text-zinc-400'>
                        Show to
                    </legend>
                    <div className='flex flex-wrap gap-2'>
                        <button
                            type='button'
                            onClick={() => {
                                setAudience('everyone')
                                setSelectedPlayer(null)
                                setPlayerQuery('')
                            }}
                            className={`cursor-pointer rounded-full px-3 py-1.5 text-sm transition-colors ${
                                audience === 'everyone'
                                    ? 'bg-pink-500 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                            }`}
                        >
                            Everyone
                        </button>
                        <button
                            type='button'
                            onClick={() => setAudience('user')}
                            className={`cursor-pointer rounded-full px-3 py-1.5 text-sm transition-colors ${
                                audience === 'user'
                                    ? 'bg-pink-500 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                            }`}
                        >
                            One user
                        </button>
                    </div>
                </fieldset>
                {audience === 'user' && (
                    <div className='space-y-2'>
                        {selectedPlayer ? (
                            <div className='flex items-start justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950'>
                                <div className='min-w-0'>
                                    <p className='truncate text-sm font-medium'>
                                        {playerLabel(selectedPlayer)}
                                    </p>
                                    <p className='mt-0.5 font-mono text-xs break-all text-gray-500 dark:text-zinc-400'>
                                        {selectedPlayer.id}
                                    </p>
                                </div>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setSelectedPlayer(null)
                                        setPlayerQuery('')
                                    }}
                                    className='shrink-0 cursor-pointer rounded-full bg-gray-200 px-3 py-1 text-xs text-gray-700 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                                >
                                    Change
                                </button>
                            </div>
                        ) : (
                            <>
                                <label className='block'>
                                    <span className='mb-2 block text-sm text-gray-600 dark:text-zinc-400'>
                                        User ID or nickname
                                    </span>
                                    <input
                                        type='text'
                                        value={playerQuery}
                                        onChange={(event) =>
                                            setPlayerQuery(event.target.value)
                                        }
                                        placeholder='Paste a user ID or search a nickname'
                                        autoComplete='off'
                                        spellCheck={false}
                                        className='w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base focus:border-transparent focus:ring-2 focus:ring-black focus:outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:focus:ring-zinc-300'
                                    />
                                </label>
                                {isSearching && (
                                    <p className='text-xs text-gray-500 dark:text-zinc-400'>
                                        Searching...
                                    </p>
                                )}
                                {searchError && !isSearching && (
                                    <p className='text-xs text-gray-500 dark:text-zinc-400'>
                                        {searchError}
                                    </p>
                                )}
                                {playerResults.length > 0 && (
                                    <ul className='overflow-hidden rounded-md border border-gray-200 dark:border-zinc-700'>
                                        {playerResults.map((player) => (
                                            <li
                                                key={player.id}
                                                className='border-t border-gray-100 first:border-t-0 dark:border-zinc-800'
                                            >
                                                <button
                                                    type='button'
                                                    onClick={() => {
                                                        setSelectedPlayer(player)
                                                        setPlayerQuery('')
                                                        setPlayerResults([])
                                                    }}
                                                    className='flex w-full cursor-pointer flex-col items-start px-3 py-2 text-left transition-colors hover:bg-gray-50 dark:hover:bg-zinc-800'
                                                >
                                                    <span className='text-sm font-medium'>
                                                        {playerLabel(player)}
                                                    </span>
                                                    <span className='font-mono text-xs break-all text-gray-500 dark:text-zinc-400'>
                                                        {player.id}
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        )}
                    </div>
                )}
                {error && <p className='text-sm text-red-600'>{error}</p>}
                <button
                    type='submit'
                    disabled={isPublishing || !canPublish}
                    className='cursor-pointer rounded-full bg-pink-500 px-4 py-2 font-medium text-white transition-colors hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-pink-400'
                >
                    {isPublishing ? 'Publishing...' : 'Publish'}
                </button>
            </form>

            <div className='space-y-4'>
                <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
                    <h2 className='text-sm text-gray-600 dark:text-zinc-400'>
                        Active now
                    </h2>
                    {isLoading ? (
                        <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                            Loading...
                        </p>
                    ) : active ? (
                        <>
                            <p className='mt-3 text-sm leading-relaxed break-words whitespace-pre-wrap'>
                                {active.message}
                            </p>
                            <p className='mt-2 text-xs text-gray-500 dark:text-zinc-400'>
                                Shows for{' '}
                                {formatDuration(active.display_seconds)}
                                {' · '}
                                {audienceLabel(
                                    active.target_user_id,
                                    playerLookup
                                )}
                            </p>
                            {active.target_user_id && (
                                <p className='mt-1 font-mono text-xs break-all text-gray-500 dark:text-zinc-400'>
                                    {active.target_user_id}
                                </p>
                            )}
                            <button
                                type='button'
                                onClick={clearActive}
                                disabled={isClearing}
                                className='mt-4 cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-600'
                            >
                                {isClearing ? 'Clearing...' : 'Clear'}
                            </button>
                        </>
                    ) : (
                        <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                            No announcement is live.
                        </p>
                    )}
                </section>

                <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
                    <h2 className='text-sm text-gray-600 dark:text-zinc-400'>
                        Recent
                    </h2>
                    {isLoading ? (
                        <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                            Loading...
                        </p>
                    ) : announcements.length === 0 ? (
                        <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                            Nothing published yet.
                        </p>
                    ) : (
                        <ul className='mt-3 space-y-3'>
                            {announcements.map((item) => (
                                <li
                                    key={item.id}
                                    className='border-t border-gray-100 pt-3 first:border-t-0 first:pt-0 dark:border-zinc-800'
                                >
                                    <p className='text-sm leading-relaxed break-words whitespace-pre-wrap'>
                                        {item.message}
                                    </p>
                                    <div className='mt-2 flex flex-wrap items-center gap-2'>
                                        <span className='text-xs text-gray-500 dark:text-zinc-400'>
                                            {formatDuration(
                                                item.display_seconds
                                            )}
                                            {' · '}
                                            {audienceLabel(
                                                item.target_user_id,
                                                playerLookup
                                            )}
                                        </span>
                                        {item.is_active ? (
                                            <span className='rounded-full bg-pink-500 px-2 py-0.5 text-xs text-white'>
                                                Active
                                            </span>
                                        ) : (
                                            <button
                                                type='button'
                                                onClick={() =>
                                                    republish(item.id)
                                                }
                                                disabled={pendingId === item.id}
                                                className='cursor-pointer rounded-full bg-gray-100 px-3 py-1 text-xs transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                            >
                                                {pendingId === item.id
                                                    ? 'Publishing...'
                                                    : 'Publish again'}
                                            </button>
                                        )}
                                    </div>
                                    {item.target_user_id && (
                                        <p className='mt-1 font-mono text-xs break-all text-gray-500 dark:text-zinc-400'>
                                            {item.target_user_id}
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
            </div>
        </div>
    )
}
