import { notFound } from 'next/navigation'
import EncoreTop100Chart from '@/components/encore/EncoreTop100Chart'
import { isEncoreModeEnabled } from '@/lib/music'

export default function EncoreTop100Page() {
    if (!isEncoreModeEnabled()) notFound()
    return <EncoreTop100Chart />
}
