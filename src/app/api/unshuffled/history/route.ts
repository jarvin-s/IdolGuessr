import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

interface SongJoin {
    id: number
    itunes_track_id: number
    song_name: string
    artist_name: string
    giphy_id: string | null
}

interface DailyJoin {
    id: number
    song_id: number
    play_date: string
    unshuffled_songs: SongJoin | SongJoin[] | null
}

function amsterdamToday() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Amsterdam',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date())
}

function songFromJoin(join: DailyJoin['unshuffled_songs']): SongJoin | null {
    if (!join) return null
    return Array.isArray(join) ? (join[0] ?? null) : join
}

export async function GET(request: NextRequest) {
    const date = request.nextUrl.searchParams.get('date')
    const today = amsterdamToday()

    let admin: Awaited<ReturnType<typeof createAdminSupabase>>
    try {
        admin = await createAdminSupabase()
    } catch (error) {
        const message =
            error instanceof Error ? error.message : 'Admin client unavailable'
        return NextResponse.json({ error: message }, { status: 500 })
    }

    if (!date) {
        const { data, error } = await admin
            .from('unshuffled_dailies')
            .select('play_date')
            .lt('play_date', today)
            .order('play_date', { ascending: true })
        if (error) {
            return NextResponse.json({ error: error.message }, { status: 500 })
        }
        return NextResponse.json({
            dates: (data ?? []).map((row) => String(row.play_date).slice(0, 10)),
        })
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today) {
        return NextResponse.json({ error: 'No song for that date' }, { status: 404 })
    }

    const { data, error } = await admin
        .from('unshuffled_dailies')
        .select(
            'id, song_id, play_date, unshuffled_songs(id, itunes_track_id, song_name, artist_name, giphy_id)'
        )
        .eq('play_date', date)
        .lt('play_date', today)
        .maybeSingle<DailyJoin>()

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const song = songFromJoin(data?.unshuffled_songs ?? null)
    if (!data || !song) {
        return NextResponse.json({ error: 'No song for that date' }, { status: 404 })
    }

    const endAt = new Date(`${data.play_date}T00:00:00+01:00`)
    endAt.setUTCDate(endAt.getUTCDate() + 1)

    return NextResponse.json({
        daily_id: data.id,
        song_id: song.id,
        itunes_track_id: song.itunes_track_id,
        song_name: song.song_name,
        artist_name: song.artist_name,
        play_date: data.play_date,
        end_at: endAt.toISOString(),
        server_now: new Date().toISOString(),
        giphy_id: song.giphy_id,
    })
}
