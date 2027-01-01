import { NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'

const LOOKUP_CHUNK = 140
const BATCH_FRACTION = 7

function upgradeArtwork(url: unknown): string | null {
    if (typeof url !== 'string' || !url) return null
    return url.replace(/\/\d+x\d+bb\./, '/600x600bb.')
}

function amsterdamDateOffset(daysOffset: number): string {
    const now = new Date()
    const target = new Date(now.getTime() + daysOffset * 86_400_000)
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Amsterdam',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(target)
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
    const m = parts.find((p) => p.type === 'month')?.value ?? '01'
    const d = parts.find((p) => p.type === 'day')?.value ?? '01'
    return `${y}-${m}-${d}`
}

interface ItunesItem {
    trackId?: number
    previewUrl?: string
    artworkUrl100?: string
    artworkUrl60?: string
    trackViewUrl?: string
    releaseDate?: string
}

async function lookupTracks(ids: number[]): Promise<Map<number, ItunesItem>> {
    const found = new Map<number, ItunesItem>()
    for (let i = 0; i < ids.length; i += LOOKUP_CHUNK) {
        const chunk = ids.slice(i, i + LOOKUP_CHUNK)
        const res = await fetch(
            `https://itunes.apple.com/lookup?id=${chunk.join(',')}&entity=song`
        )
        if (!res.ok) continue
        const body = (await res.json()) as { results?: ItunesItem[] }
        for (const item of body.results ?? []) {
            if (typeof item.trackId === 'number') {
                found.set(item.trackId, item)
            }
        }
    }
    return found
}

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET?.trim()
    const auth = request.headers.get('authorization')
    if (!secret || auth !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = await createAdminSupabase()

    // 1. Ensure the next 3 days of Encore dailies exist (today + next 2 days).
    const upcomingDates = [0, 1, 2].map(amsterdamDateOffset)
    const dailyTrackIds = new Set<number>()
    for (const date of upcomingDates) {
        const { data } = await supabase.rpc('ensure_encore_daily', {
            p_play_date: date,
        })
        const trackId = (data as { track_id?: number } | null)?.track_id
        if (typeof trackId === 'number') dailyTrackIds.add(trackId)
    }

    // 2. Refresh ~1/7th of the catalogue (oldest preview_checked_at first) + upcoming daily tracks.
    const { count: totalCount } = await supabase
        .from('music_tracks')
        .select('id', { count: 'exact', head: true })

    const batchLimit = Math.max(
        50,
        Math.ceil((totalCount ?? 0) / BATCH_FRACTION)
    )

    const { data: staleRows, error: staleError } = await supabase
        .from('music_tracks')
        .select('id, itunes_track_id')
        .order('preview_checked_at', { ascending: true, nullsFirst: true })
        .limit(batchLimit)

    if (staleError) {
        return NextResponse.json({ error: staleError.message }, { status: 500 })
    }

    const toRefresh = new Map<number, number>()
    for (const row of staleRows ?? []) {
        toRefresh.set(Number(row.id), Number(row.itunes_track_id))
    }

    if (dailyTrackIds.size > 0) {
        const { data: dailyRows } = await supabase
            .from('music_tracks')
            .select('id, itunes_track_id')
            .in('id', [...dailyTrackIds])
        for (const row of dailyRows ?? []) {
            toRefresh.set(Number(row.id), Number(row.itunes_track_id))
        }
    }

    const itunesIds = [...new Set(toRefresh.values())]
    const found = await lookupTracks(itunesIds)
    const now = new Date().toISOString()

    let updated = 0
    let unavailable = 0

    for (const [id, itunesTrackId] of toRefresh.entries()) {
        const item = found.get(itunesTrackId)
        if (!item?.previewUrl) {
            await supabase
                .from('music_tracks')
                .update({
                    playable: false,
                    preview_checked_at: now,
                })
                .eq('id', id)
            unavailable += 1
            continue
        }
        const releaseYear = item.releaseDate
            ? Number.parseInt(item.releaseDate.slice(0, 4), 10) || null
            : null
        await supabase
            .from('music_tracks')
            .update({
                preview_url: item.previewUrl,
                artwork_url: upgradeArtwork(
                    item.artworkUrl100 ?? item.artworkUrl60
                ),
                track_view_url: item.trackViewUrl ?? null,
                preview_ms: 30000,
                release_year: releaseYear,
                playable: true,
                preview_failures: 0,
                preview_checked_at: now,
            })
            .eq('id', id)
        updated += 1
    }

    return NextResponse.json({
        ok: true,
        upcomingDates,
        checked: toRefresh.size,
        updated,
        unavailable,
    })
}
