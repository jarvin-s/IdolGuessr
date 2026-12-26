import type { ReactNode } from 'react'
import { maleoTrials } from '@/components/leaderboard/fonts'
import { padRank } from '@/components/leaderboard/chart'

export default function YouStrip({
    ranked,
    rank,
    nickname,
    line,
    metric,
    unit,
}: {
    ranked: boolean
    rank: number | null
    nickname: string | null
    line: ReactNode
    metric?: string
    unit?: string
}) {
    return (
        <div className='mt-3 flex items-center gap-3 rounded-xl border border-pink-600 bg-pink-50 px-3 py-2.5 sm:mt-4 sm:px-3.5 sm:py-3 dark:border-pink-500 dark:bg-[#18181b]'>
            <span
                className={`${maleoTrials.className} rounded-md bg-pink-700 px-[7px] py-1 text-[13px] tracking-[0.12em] text-white`}
            >
                YOU
            </span>
            <div className='min-w-0 flex-1'>
                <div
                    className={`${maleoTrials.className} text-xl leading-none tracking-[0.04em]`}
                >
                    {ranked && rank
                        ? `#${padRank(rank)}  ${nickname ?? 'Player'}`
                        : 'UNRANKED'}
                </div>
                <div className='mt-[3px] text-[13px] text-zinc-500 dark:text-zinc-400'>
                    {line}
                </div>
            </div>
            {ranked && metric ? (
                <div className='text-right'>
                    <div
                        className={`${maleoTrials.className} text-2xl leading-none`}
                    >
                        {metric}
                    </div>
                    {unit ? (
                        <div
                            className={`${maleoTrials.className} text-[11px] tracking-[0.12em] text-zinc-500 dark:text-zinc-400`}
                        >
                            {unit}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    )
}
