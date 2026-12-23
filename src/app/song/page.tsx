import { notFound } from 'next/navigation'
import SongGame from '@/components/song/SongGame'
import { isSongModeEnabled } from '@/lib/music'

export default function SongDailyPage() {
    if (!isSongModeEnabled()) notFound()
    return <SongGame mode='daily' />
}
