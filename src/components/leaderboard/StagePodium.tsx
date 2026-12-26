'use client'

import { motion } from 'motion/react'
import PlayerAvatar from '@/components/leaderboard/PlayerAvatar'
import RankEmblem from '@/components/leaderboard/RankEmblem'
import TierPill from '@/components/leaderboard/TierPill'
import YouBadge from '@/components/leaderboard/YouBadge'
import { maleoTrials, proximaNovaBold } from '@/components/leaderboard/fonts'
import { padRank, type ChartRow } from '@/components/leaderboard/chart'

const PODIUM = [2, 1, 3] as const
const BARS = [12, 20, 15, 28, 17, 23, 13] as const

function accentClass(rank: number) {
    if (rank === 1) return 'text-pink-600 dark:text-pink-500'
    if (rank === 2) return 'text-zinc-500 dark:text-zinc-400'
    return 'text-[#8d6248] dark:text-[#a87858]'
}

function barClass(rank: number) {
    if (rank === 1) return 'bg-pink-600 dark:bg-pink-500'
    if (rank === 2) return 'bg-zinc-500 dark:bg-zinc-400'
    return 'bg-[#8d6248] dark:bg-[#a87858]'
}

function ringClass(rank: number) {
    if (rank === 1) return 'border-2 border-pink-600 dark:border-pink-500'
    if (rank === 2) return 'border-2 border-zinc-500 dark:border-zinc-400'
    return 'border-2 border-[#8d6248] dark:border-[#a87858]'
}

export default function StagePodium({
    rows,
    unit,
    detailSuffix,
}: {
    rows: ChartRow[]
    unit: string
    detailSuffix?: string
}) {
    if (rows.length === 0) return null

    return (
        <section className='mt-4 sm:mt-5' aria-label='Top 3'>
            <div className='grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1.15fr_1fr] sm:gap-3'>
                {PODIUM.map((rank, idx) => {
                    const entry = rows.find((row) => row.rank === rank) ?? null
                    const first = rank === 1
                    const order = first
                        ? 'order-first col-span-2 sm:order-none sm:col-span-1'
                        : 'sm:order-none'
                    if (!entry) {
                        return (
                            <div
                                key={rank}
                                className={`min-h-[120px] rounded-[14px] border border-dashed border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-[#121215] ${order}`}
                                aria-hidden
                            />
                        )
                    }
                    return (
                        <motion.article
                            key={rank}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.28, delay: idx * 0.05 }}
                            className={`relative flex flex-col items-center overflow-hidden rounded-[14px] bg-zinc-50 dark:bg-[#121215] ${
                                first
                                    ? 'border-[1.5px] border-pink-600 px-3 pt-4 dark:border-pink-500'
                                    : 'border border-zinc-200 px-2.5 pt-3 dark:border-zinc-800'
                            } ${order}`}
                        >
                            <div
                                className={`absolute inset-x-0 top-0 h-1 ${barClass(rank)}`}
                            />
                            <div
                                className={`mt-1.5 flex items-center gap-2 ${accentClass(rank)}`}
                            >
                                <RankEmblem rank={rank} />
                                <span
                                    className={`${maleoTrials.className} leading-none tracking-[0.04em] ${
                                        first ? 'text-[34px]' : 'text-[26px]'
                                    }`}
                                >
                                    #{padRank(rank)}
                                </span>
                            </div>
                            <div className='mt-2.5'>
                                <PlayerAvatar
                                    nickname={entry.nickname}
                                    src={entry.avatar_url}
                                    size={first ? 84 : 64}
                                    ringClass={ringClass(rank)}
                                />
                            </div>
                            <p
                                className={`${proximaNovaBold.className} mt-2 max-w-full truncate px-1 text-center ${
                                    first ? 'text-base' : 'text-sm'
                                }`}
                            >
                                {entry.nickname}
                            </p>
                            {entry.is_me ? (
                                <div className='mt-1'>
                                    <YouBadge />
                                </div>
                            ) : null}
                            {entry.rating != null ? (
                                <div className='mt-1.5'>
                                    <TierPill rating={entry.rating} />
                                </div>
                            ) : null}
                            <p
                                className={`${maleoTrials.className} mt-1.5 leading-none tracking-[0.03em] ${
                                    first ? 'text-[28px]' : 'text-[22px]'
                                }`}
                            >
                                {entry.metric}
                            </p>
                            <p
                                className={`${maleoTrials.className} mt-0.5 text-[11px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400`}
                            >
                                {unit}
                            </p>
                            {entry.detail ? (
                                <p className='mt-1 text-xs text-zinc-500 dark:text-zinc-400'>
                                    {entry.detail}
                                    {detailSuffix ? ` ${detailSuffix}` : ''}
                                </p>
                            ) : null}
                            <div
                                className={`mt-3 flex w-full items-end justify-center gap-1 border-t border-zinc-200 bg-zinc-100 pb-2 dark:border-zinc-800 dark:bg-[#18181b] ${
                                    first
                                        ? 'h-[54px]'
                                        : rank === 2
                                          ? 'h-9'
                                          : 'h-[26px]'
                                }`}
                            >
                                {BARS.map((height, i) => (
                                    <span
                                        key={i}
                                        className={`block w-[5px] ${
                                            i === 3
                                                ? barClass(rank)
                                                : 'bg-zinc-400 opacity-55 dark:bg-zinc-500'
                                        }`}
                                        style={{
                                            height: first
                                                ? height
                                                : Math.max(8, height - 6),
                                        }}
                                    />
                                ))}
                            </div>
                        </motion.article>
                    )
                })}
            </div>
        </section>
    )
}
