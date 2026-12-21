export default function SeatBadge({
    kind,
    compact = false,
}: {
    kind: 'host' | 'you' | 'creator'
    compact?: boolean
}) {
    const you = kind === 'you'
    const creator = kind === 'creator'
    const label = you ? 'YOU' : creator ? 'CREATOR' : 'HOST'
    const tone = you
        ? 'bg-pink-600 text-white'
        : creator
          ? 'bg-violet-500 text-white'
          : 'bg-amber-400 text-zinc-950'
    return (
        <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full font-bold tracking-wide ${
                compact
                    ? 'px-1.5 py-0.5 text-[10px]'
                    : 'px-1.5 py-0.5 text-[10px] sm:px-2 sm:py-0.5 sm:text-sm'
            } ${tone}`}
        >
            {you ? <UserIcon compact={compact} /> : <CrownIcon compact={compact} />}
            {label}
        </span>
    )
}

function UserIcon({ compact }: { compact: boolean }) {
    return (
        <svg
            className={compact ? 'size-3' : 'size-3 sm:size-5'}
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden
        >
            <path d='M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.4 0-6.2 1.8-6.2 4.2V20h12.4v-1.8c0-2.4-2.8-4.2-6.2-4.2z' />
        </svg>
    )
}

function CrownIcon({ compact }: { compact: boolean }) {
    return (
        <svg
            className={compact ? 'size-3' : 'size-3 sm:size-5'}
            viewBox='0 0 24 24'
            fill='currentColor'
            aria-hidden
        >
            <path d='M3 17h18l-1.6-9-4.6 4.2L12 6l-2.8 6.2L4.6 8z' />
        </svg>
    )
}
