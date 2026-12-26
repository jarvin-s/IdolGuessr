export default function RankEmblem({
    rank,
    className,
}: {
    rank: number
    className?: string
}) {
    if (rank === 1) {
        return (
            <svg
                width='22'
                height='18'
                viewBox='0 0 22 18'
                aria-hidden='true'
                className={className}
            >
                <path
                    d='M2 15 L4.2 5.5 L8.2 10 L11 2.5 L13.8 10 L17.8 5.5 L20 15 Z'
                    fill='currentColor'
                />
                <rect
                    x='2'
                    y='15.2'
                    width='18'
                    height='2'
                    fill='currentColor'
                />
            </svg>
        )
    }
    if (rank === 2) {
        return (
            <svg
                width='18'
                height='18'
                viewBox='0 0 18 18'
                aria-hidden='true'
                className={className}
            >
                <path
                    d='M9 1.5 L16.5 9 L9 16.5 L1.5 9 Z'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='1.6'
                />
                <path d='M9 5.2 L12.8 9 L9 12.8 L5.2 9 Z' fill='currentColor' />
            </svg>
        )
    }
    return (
        <svg
            width='18'
            height='18'
            viewBox='0 0 18 18'
            aria-hidden='true'
            className={className}
        >
            <path
                d='M9 2 L16 15.5 H2 Z'
                fill='none'
                stroke='currentColor'
                strokeWidth='1.6'
            />
            <path d='M9 7 L12.4 13.4 H5.6 Z' fill='currentColor' />
        </svg>
    )
}
