'use client'

import { useRouter } from 'next/navigation'
import IndexModal from '@/components/modals/IndexModal'

export default function HomeMenu() {
    const router = useRouter()
    const go = (href: string) => router.push(href, { scroll: false })

    return (
        <IndexModal
            isOpen
            onDaily={() => go('/visual')}
            onInfinite={() => go('/visual/infinite')}
            onHangul={() => go('/hangul')}
            onChallenge={() => go('/challenge')}
            onDuels={() => go('/duels')}
            onParty={() => go('/party')}
            onUnshuffled={() => go('/unshuffled/infinite')}
            onUnshuffledDaily={() => go('/unshuffled')}
            onEncore={() => go('/encore/infinite')}
            onEncoreDaily={() => go('/encore')}
            onClassic={() => go('/classic/infinite')}
            onClassicDaily={() => go('/classic')}
        />
    )
}
