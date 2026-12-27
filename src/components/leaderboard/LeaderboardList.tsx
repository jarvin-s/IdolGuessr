'use client'

import PlayerAvatar from '@/components/leaderboard/PlayerAvatar'
import TierPill from '@/components/leaderboard/TierPill'
import YouBadge from '@/components/leaderboard/YouBadge'
import { maleoTrials, proximaNovaBold } from '@/components/leaderboard/fonts'
import { padRank, type ChartRow } from '@/components/leaderboard/chart'
import AwardList from '@/components/profile/AwardList'
import PlayerProfileLink from '@/components/profile/PlayerProfileLink'

export default function LeaderboardList({
    rows,
    empty,
    metricHead,
    detailHead,
    searching,
}: {
    rows: ChartRow[]
    empty: string
    metricHead: string
    detailHead: string
    searching: boolean
}) {
    const hasDetail = Boolean(detailHead)
    const columns = hasDetail
        ? 'grid-cols-[36px_32px_minmax(0,1fr)_72px] sm:grid-cols-[52px_40px_minmax(0,1.4fr)_minmax(90px,0.8fr)_110px]'
        : 'grid-cols-[36px_32px_minmax(0,1fr)_72px] sm:grid-cols-[52px_40px_minmax(0,1fr)_110px]'

    return (
        <section className='mt-4 sm:mt-5'>
            <div
                className={`${maleoTrials.className} grid ${columns} gap-2.5 px-2.5 pb-2 text-[11px] tracking-[0.12em] text-zinc-500 uppercase dark:text-zinc-500`}
            >
                <span>Rank</span>
                <span />
                <span>Player</span>
                {hasDetail ? (
                    <span className='hidden text-right sm:block'>
                        {detailHead}
                    </span>
                ) : null}
                <span className='text-right'>{metricHead}</span>
            </div>
            {rows.length === 0 ? (
                <p className='px-2.5 text-sm text-zinc-500'>{empty}</p>
            ) : (
                <ol className='flex flex-col gap-1.5'>
                    {rows.map((row) => (
                        <li
                            key={`${row.rank}-${row.nickname}`}
                            className={`grid ${columns} min-h-[52px] items-center gap-2.5 rounded-[10px] border px-2.5 py-1.5 ${
                                row.is_me
                                    ? 'border-pink-600 bg-pink-50 dark:border-pink-500 dark:bg-[#18181b]'
                                    : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#0d0d10]'
                            }`}
                        >
                            <span
                                className={`${maleoTrials.className} text-lg tracking-[0.04em] tabular-nums ${
                                    searching && row.rank <= 3
                                        ? 'text-pink-600 dark:text-pink-500'
                                        : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                            >
                                #{padRank(row.rank)}
                            </span>
                            <PlayerProfileLink
                                userId={row.user_id}
                                enabled={Boolean(row.user_id)}
                                nickname={row.nickname}
                                avatarUrl={row.avatar_url}
                                className='inline-flex'
                            >
                                <PlayerAvatar
                                    nickname={row.nickname}
                                    src={row.avatar_url}
                                    size={32}
                                    ringClass={
                                        row.is_me
                                            ? 'border-2 border-pink-600 dark:border-pink-500'
                                            : 'border-2 border-zinc-300 dark:border-zinc-600'
                                    }
                                />
                            </PlayerProfileLink>
                            <span className='flex min-w-0 flex-wrap items-center gap-2'>
                                <PlayerProfileLink
                                    userId={row.user_id}
                                    enabled={Boolean(row.user_id)}
                                    nickname={row.nickname}
                                    avatarUrl={row.avatar_url}
                                    className='min-w-0'
                                >
                                    <span
                                        className={`${proximaNovaBold.className} truncate text-sm`}
                                    >
                                        {row.nickname}
                                    </span>
                                </PlayerProfileLink>
                                {row.is_me ? <YouBadge /> : null}
                                <AwardList
                                    badges={row.badges}
                                    limit={2}
                                    compact
                                />
                                {row.rating != null ? (
                                    <span className='hidden sm:inline-flex'>
                                        <TierPill rating={row.rating} />
                                    </span>
                                ) : null}
                            </span>
                            {hasDetail ? (
                                <span className='hidden text-right text-[13px] text-zinc-500 tabular-nums sm:block dark:text-zinc-400'>
                                    {row.detail}
                                </span>
                            ) : null}
                            <span
                                className={`${maleoTrials.className} text-right text-xl tracking-[0.03em] tabular-nums`}
                            >
                                {row.metric}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    )
}
