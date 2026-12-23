'use client'

export default function AppleMusicCredit({
    trackViewUrl,
    className = 'mt-8 text-center text-sm text-gray-500 dark:text-zinc-500',
}: {
    trackViewUrl?: string | null
    className?: string
}) {
    return (
        <p className={className}>
            {trackViewUrl ? (
                <a
                    href={trackViewUrl}
                    target='_blank'
                    rel='noreferrer'
                    className='underline hover:text-gray-700 dark:hover:text-zinc-300'
                >
                    Preview courtesy of Apple Music
                </a>
            ) : (
                'Preview courtesy of Apple Music'
            )}
        </p>
    )
}
