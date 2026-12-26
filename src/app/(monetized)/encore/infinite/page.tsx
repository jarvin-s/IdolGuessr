import { notFound } from 'next/navigation'
import EncoreGame from '@/components/encore/EncoreGame'
import { isEncoreModeEnabled } from '@/lib/music'

export default function EncoreInfinitePage() {
    if (!isEncoreModeEnabled()) notFound()
    return <EncoreGame mode='infinite' />
}
