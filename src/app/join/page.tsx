import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DuelsHub } from '@/app/duels/page'

export const metadata: Metadata = {
    title: { absolute: 'Duels - IdolGuessr' },
}

export default function JoinPage() {
    return (
        <Suspense>
            <DuelsHub initialStep='join' />
        </Suspense>
    )
}
