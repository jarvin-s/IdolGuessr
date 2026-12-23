export type MusicGame = 'unshuffled' | 'song'
export type PlayMode = 'daily' | 'infinite'

export interface GroupOption {
    name: string
    count: number
    gen?: number | null
    category?: string | null
}

export const MUSIC_GAMES: Record<
    MusicGame,
    {
        title: string
        tagline: string
        dailyPath: string
        infinitePath: string
    }
> = {
    unshuffled: {
        title: 'Unshuffled',
        tagline: 'Put a scrambled song back together',
        dailyPath: '/unshuffled',
        infinitePath: '/unshuffled/infinite',
    },
    song: {
        title: 'Song',
        tagline: 'Name the song from a tiny clip',
        dailyPath: '/song',
        infinitePath: '/song/infinite',
    },
}

export const MODE_META: Record<
    'classic' | MusicGame,
    {
        title: string
        tagline: string
        dailyPath: string
        infinitePath: string
    }
> = {
    classic: {
        title: 'Classic',
        tagline: 'Guess the idol based on clues after every turn',
        dailyPath: '/classic',
        infinitePath: '/classic/infinite',
    },
    ...MUSIC_GAMES,
}

export function isSongModeEnabled(): boolean {
    if (process.env.NEXT_PUBLIC_SONG_MODE_ENABLED === 'false') return false
    if (
        typeof window === 'undefined' &&
        process.env.SONG_MODE_ENABLED === 'false'
    ) {
        return false
    }
    return true
}
