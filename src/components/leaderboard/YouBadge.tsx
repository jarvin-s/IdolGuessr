import { maleoTrials } from '@/components/leaderboard/fonts'

export default function YouBadge() {
    return (
        <span
            className={`${maleoTrials.className} rounded-full bg-pink-700 px-1.5 py-0.5 text-[10px] tracking-[0.1em] text-white uppercase`}
        >
            YOU
        </span>
    )
}
