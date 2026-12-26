export default function EncoreIcon({
    size = 24,
}: {
    size?: number | string
}) {
    return (
        <svg width={size} height={size} viewBox='0 0 24 24' aria-hidden>
            <path
                fill='currentColor'
                d='M12 3v10.55A4 4 0 1 0 14 17V7h4V3z'
            />
        </svg>
    )
}
