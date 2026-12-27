'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthProvider'
import AwardList from '@/components/profile/AwardList'
import ProfileStatsBoard, {
    ProfileCardSkeleton,
} from '@/components/profile/ProfileStatsBoard'
import { formatJoinedDate } from '@/lib/profileStats'
import {
    fetchPublicProfile,
    isUserId,
    type PublicProfile,
} from '@/lib/publicProfile'

type LoadState =
    | { status: 'loading' }
    | { status: 'missing' }
    | { status: 'error' }
    | { status: 'ready'; profile: PublicProfile }

export default function PublicProfilePage() {
    const params = useParams<{ user_id: string }>()
    const userId = typeof params.user_id === 'string' ? params.user_id : ''
    const { profile: me } = useAuth()
    const [load, setLoad] = useState<LoadState>({ status: 'loading' })

    useEffect(() => {
        if (!isUserId(userId)) {
            setLoad({ status: 'missing' })
            return
        }
        let cancelled = false
        setLoad({ status: 'loading' })
        void fetchPublicProfile(userId)
            .then((profile) => {
                if (cancelled) return
                setLoad(
                    profile
                        ? { status: 'ready', profile }
                        : { status: 'missing' }
                )
            })
            .catch(() => {
                if (!cancelled) setLoad({ status: 'error' })
            })
        return () => {
            cancelled = true
        }
    }, [userId])

    const displayName =
        load.status === 'ready' ? load.profile.nickname : 'Player'
    const joined =
        load.status === 'ready'
            ? formatJoinedDate(load.profile.created_at)
            : null
    const ownProfile = Boolean(me?.id && me.id === userId)

    return (
        <main className='mx-auto min-h-screen max-w-[960px] px-3.5 py-10 sm:px-7'>
            <Link
                href='/leaderboard'
                className='inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-full bg-gray-200 px-3 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                aria-label='Back to the leaderboard'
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
                    Back to the leaderboard
                </span>
            </Link>

            {load.status === 'loading' ? (
                <div className='mt-6 space-y-3'>
                    <div className='mx-auto size-28 animate-pulse rounded-full bg-gray-200 dark:bg-zinc-800' />
                    <div className='mx-auto h-9 w-40 animate-pulse rounded bg-gray-200 dark:bg-zinc-800' />
                    {Array.from({ length: 5 }, (_, index) => (
                        <ProfileCardSkeleton key={index} />
                    ))}
                </div>
            ) : null}

            {load.status === 'missing' || load.status === 'error' ? (
                <div className='mt-10 text-center'>
                    <h1 className='text-2xl font-bold'>Profile not found</h1>
                    <p className='mt-2 text-sm text-gray-500 dark:text-zinc-400'>
                        {load.status === 'error'
                            ? "Couldn't load this profile."
                            : 'This player does not have a public profile.'}
                    </p>
                </div>
            ) : null}

            {load.status === 'ready' ? (
                <>
                    <div className='mt-6'>
                        <div className='mx-auto flex size-28 items-center justify-center overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800'>
                            {load.profile.avatar_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={load.profile.avatar_url}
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
                        <h1 className='mt-4 truncate text-center text-3xl font-bold'>
                            {displayName}
                        </h1>
                        <AwardList
                            badges={load.profile.badges}
                            className='mt-2 justify-center'
                        />
                        {joined ? (
                            <p className='mt-1 text-center text-sm text-gray-500 dark:text-zinc-400'>
                                Joined {joined}
                            </p>
                        ) : null}
                        {ownProfile ? (
                            <p className='mt-3 text-center'>
                                <Link
                                    href='/profile'
                                    className='text-sm font-medium text-pink-600 hover:underline'
                                >
                                    Edit profile
                                </Link>
                            </p>
                        ) : null}
                    </div>

                    <ProfileStatsBoard
                        streaks={load.profile.streaks}
                        ranked={load.profile.ranked}
                        duel={{
                            status: 'ready',
                            data: load.profile.duels,
                        }}
                        party={{
                            status: 'ready',
                            data: load.profile.party,
                        }}
                    />
                </>
            ) : null}
        </main>
    )
}
