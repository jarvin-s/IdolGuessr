import type { ClassicMode } from '@/lib/classic'
import type { UnshuffledMode } from '@/lib/unshuffled'

export type NavGameMode = 'daily' | 'unlimited' | 'hangul' | 'classic' | 'duels'

export type GameId =
    | 'classic'
    | 'visual'
    | 'unshuffled'
    | 'hangul'
    | 'multiplayer'

export const legalLinks = [
    { href: '/privacy-policy', label: 'Privacy' },
    { href: '/terms-and-conditions', label: 'Terms' },
    { href: 'mailto:idolguessr@gmail.com', label: 'Contact' },
    { href: '/faq', label: 'FAQ' },
] as const

export function gameFromPath(pathname: string): GameId | null {
    if (pathname.startsWith('/classic')) return 'classic'
    if (pathname.startsWith('/unshuffled')) return 'unshuffled'
    if (pathname.startsWith('/hangul')) return 'hangul'
    if (
        pathname.startsWith('/duels') ||
        pathname.startsWith('/party') ||
        pathname.startsWith('/join')
    ) {
        return 'multiplayer'
    }
    if (
        pathname === '/infinite' ||
        pathname.startsWith('/visual') ||
        pathname.startsWith('/challenge')
    ) {
        return 'visual'
    }
    return null
}

export function classicMode(pathname: string): ClassicMode | undefined {
    if (pathname.startsWith('/classic/infinite')) return 'infinite'
    if (pathname === '/classic') return 'daily'
    return undefined
}

export function unshuffledMode(pathname: string): UnshuffledMode | undefined {
    if (pathname.startsWith('/unshuffled/infinite')) return 'infinite'
    if (pathname === '/unshuffled') return 'daily'
    return undefined
}
