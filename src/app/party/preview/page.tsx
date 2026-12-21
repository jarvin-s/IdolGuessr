import { notFound } from 'next/navigation'
import PartyLobbyPreview from '@/components/duels/PartyLobbyPreview'

export default function PartyLobbyPreviewPage() {
    if (process.env.NODE_ENV !== 'development') notFound()
    return <PartyLobbyPreview />
}
