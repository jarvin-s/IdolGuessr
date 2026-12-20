import { supabase } from '@/lib/supabase'

export type UnshuffledMode = 'daily' | 'infinite'

export interface UnshuffledSong {
    id: number
    itunesTrackId: number
    songName: string
    artistName: string
    previewUrl: string
    artworkUrl: string
    trackViewUrl: string | null
    giphyId: string | null
}

export interface UnshuffledArtist {
    name: string
    songCount: number
}

export interface UnshuffledDaily {
    dailyId: number
    endAt: string
    serverNow: string
    song: UnshuffledSong
}

interface TrackResponse {
    previewUrl: string
    artworkUrl: string
    trackViewUrl: string | null
}

interface SongRow {
    id: number
    itunes_track_id: number
    song_name: string
    artist_name: string
    giphy_id: string | null
}

interface DailyRow {
    daily_id: number
    song_id: number
    itunes_track_id: number
    song_name: string
    artist_name: string
    play_date?: string
    end_at: string
    server_now: string
    giphy_id: string | null
}

export interface UnshuffledDailyDates {
    dates: string[]
    firstDate: string | null
    lastDate: string | null
}

async function savedGif(row: SongRow): Promise<string | null> {
    if (row.giphy_id) return row.giphy_id
    try {
        const response = await fetch(`/api/unshuffled/gif?id=${row.id}`)
        if (!response.ok) return null
        const body = (await response.json()) as { giphyId?: unknown }
        return typeof body.giphyId === 'string' ? body.giphyId : null
    } catch {
        return null
    }
}

async function withPreview(row: SongRow): Promise<UnshuffledSong> {
    const [response, giphyId] = await Promise.all([
        fetch(`/api/unshuffled/track?id=${row.itunes_track_id}`),
        savedGif(row),
    ])
    if (!response.ok) {
        throw new Error('Could not load the song preview')
    }
    const track = (await response.json()) as TrackResponse

    return {
        id: row.id,
        itunesTrackId: Number(row.itunes_track_id),
        songName: row.song_name,
        artistName: row.artist_name,
        previewUrl: track.previewUrl,
        artworkUrl: track.artworkUrl,
        trackViewUrl: track.trackViewUrl,
        giphyId,
    }
}

export async function getRandomUnshuffledSong({
    artists = [],
    exclude = [],
}: {
    artists?: string[]
    exclude?: number[]
} = {}): Promise<UnshuffledSong> {
    const { data, error } = await supabase
        .rpc('get_random_unshuffled_song', {
            p_artists: artists.length > 0 ? artists : null,
            p_exclude: exclude,
        })
        .maybeSingle<SongRow>()

    if (error) throw new Error(error.message)
    if (!data) throw new Error('No unshuffled song is available')

    return withPreview(data)
}

export async function getUnshuffledArtists(): Promise<UnshuffledArtist[]> {
    const { data, error } = await supabase.rpc('get_unshuffled_artists')
    if (error) throw new Error(error.message)

    return ((data ?? []) as { artist_name: string; song_count: number }[]).map(
        (row) => ({ name: row.artist_name, songCount: row.song_count })
    )
}

export async function getCurrentUnshuffledDaily(): Promise<UnshuffledDaily> {
    const { data, error } = await supabase
        .rpc('get_current_unshuffled_daily')
        .maybeSingle<DailyRow>()

    if (error) throw new Error(error.message)
    if (!data) throw new Error('There is no song today')

    return dailyFromRow(data)
}

async function dailyFromRow(data: DailyRow): Promise<UnshuffledDaily> {
    const song = await withPreview({
        id: data.song_id,
        itunes_track_id: data.itunes_track_id,
        song_name: data.song_name,
        artist_name: data.artist_name,
        giphy_id: data.giphy_id,
    })

    return {
        dailyId: Number(data.daily_id),
        endAt: data.end_at,
        serverNow: data.server_now,
        song,
    }
}

function datesFromList(dates: string[]): UnshuffledDailyDates {
    return {
        dates,
        firstDate: dates.length > 0 ? dates[0] : null,
        lastDate: dates.length > 0 ? dates[dates.length - 1] : null,
    }
}

async function historyFromApi(date?: string): Promise<Response> {
    const url = date
        ? `/api/unshuffled/history?date=${encodeURIComponent(date)}`
        : '/api/unshuffled/history'
    return fetch(url)
}

export async function getAvailableUnshuffledDailyDates(): Promise<UnshuffledDailyDates> {
    const { data, error } = await supabase.rpc(
        'get_available_unshuffled_daily_dates'
    )
    if (!error) {
        const dates = ((data ?? []) as { play_date: string }[]).map((row) =>
            String(row.play_date).slice(0, 10)
        )
        return datesFromList(dates)
    }

    try {
        const response = await historyFromApi()
        if (!response.ok) return datesFromList([])
        const body = (await response.json()) as { dates?: unknown }
        const dates = Array.isArray(body.dates)
            ? body.dates.filter((value): value is string => typeof value === 'string')
            : []
        return datesFromList(dates)
    } catch {
        return datesFromList([])
    }
}

export async function getUnshuffledDailyByDate(
    date: string
): Promise<UnshuffledDaily | null> {
    const { data, error } = await supabase
        .rpc('get_unshuffled_daily_by_date', { p_play_date: date })
        .maybeSingle<DailyRow>()

    if (!error && data) return dailyFromRow(data)

    try {
        const response = await historyFromApi(date)
        if (!response.ok) return null
        const row = (await response.json()) as DailyRow
        if (!row?.song_id) return null
        return dailyFromRow(row)
    } catch {
        return null
    }
}

export async function submitUnshuffledResult(
    songId: number,
    checks: number,
    timeSeconds: number,
    mode: UnshuffledMode,
    dailyId?: number
) {
    const { error } = await supabase.rpc('submit_unshuffled_result', {
        p_song_id: songId,
        p_checks: checks,
        p_time_seconds: timeSeconds,
        p_mode: mode,
        p_daily_id: mode === 'daily' ? (dailyId ?? null) : null,
    })
    if (error) throw new Error(error.message)
}
