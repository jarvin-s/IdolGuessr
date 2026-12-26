'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { maleoTrials } from '@/components/leaderboard/fonts'
import { initialOf, swatchFor } from '@/components/leaderboard/chart'

export default function PlayerAvatar({
    nickname,
    src,
    size,
    ringClass,
}: {
    nickname: string
    src?: string | null
    size: number
    ringClass: string
}) {
    const [failed, setFailed] = useState(false)
    const initial = initialOf(nickname)
    useEffect(() => {
        setFailed(false)
    }, [src])
    if (src && !failed) {
        return (
            <Image
                src={src}
                alt=''
                width={size}
                height={size}
                className={`shrink-0 rounded-full object-cover ${ringClass}`}
                style={{ width: size, height: size }}
                referrerPolicy='no-referrer'
                unoptimized
                onError={() => setFailed(true)}
            />
        )
    }
    return (
        <span
            aria-hidden='true'
            className={`${maleoTrials.className} inline-flex shrink-0 items-center justify-center rounded-full text-white ${ringClass}`}
            style={{
                width: size,
                height: size,
                background: swatchFor(nickname),
                fontSize: size > 56 ? 28 : size > 40 ? 18 : 14,
                letterSpacing: '0.02em',
            }}
        >
            {initial}
        </span>
    )
}
