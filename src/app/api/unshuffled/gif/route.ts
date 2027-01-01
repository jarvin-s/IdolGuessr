import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const GIPHY_ID = /^[A-Za-z0-9]+$/

interface SongRow {
    id: number
    song_name: string
    artist_name: string
    giphy_id: string | null
}

interface GiphyGif {
    id?: string
    type?: string
    is_sticker?: boolean
}

interface GiphySearch {
    data?: GiphyGif[]
}

function gifResponse(giphyId: string | null, status = 200) {
    return NextResponse.json({ giphyId }, { status })
}

export async function GET(request: NextRequest) {
    const id = request.nextUrl.searchParams.get('id')
    if (!id || !/^\d+$/.test(id)) {
        return NextResponse.json({ error: 'Missing song id' }, { status: 400 })
    }

    let admin: Awaited<ReturnType<typeof createAdminSupabase>>
    try {
        admin = await createAdminSupabase()
    } catch (error) {
        const message =
            error instanceof Error ? error.message : 'Admin client unavailable'
        console.error('unshuffled gif admin client failed', message)
        return NextResponse.json({ error: message }, { status: 500 })
    }

    const { data, error } = await admin
        .from('unshuffled_songs')
        .select('id, song_name, artist_name, giphy_id')
        .eq('id', Number(id))
        .maybeSingle<SongRow>()

    if (error) {
        console.error('unshuffled gif song lookup failed', error.message)
        return NextResponse.json({ error: 'Could not load the song' }, { status: 502 })
    }
    if (!data) {
        return NextResponse.json({ error: 'Unknown song' }, { status: 404 })
    }
    if (data.giphy_id) return gifResponse(data.giphy_id)

    const apiKey = process.env.GIPHY_API_KEY
    if (!apiKey) {
        console.error('unshuffled gif search skipped: missing key')
        return gifResponse(null)
    }

    const search = new URL('https://api.giphy.com/v1/gifs/search')
    search.searchParams.set('api_key', apiKey)
    search.searchParams.set('q', `${data.song_name} ${data.artist_name}`)
    search.searchParams.set('rating', 'g')
    search.searchParams.set('limit', '10')

    let body: GiphySearch
    try {
        const response = await fetch(search, {
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) {
            console.error('unshuffled gif search failed', response.status)
            return gifResponse(null)
        }
        body = (await response.json()) as GiphySearch
    } catch (error) {
        console.error(
            'unshuffled gif search failed',
            error instanceof Error ? error.name : 'error'
        )
        return gifResponse(null)
    }

    const giphyId = body.data?.find((item) => {
        return (
            item.type !== 'sticker' &&
            item.is_sticker !== true &&
            typeof item.id === 'string' &&
            GIPHY_ID.test(item.id)
        )
    })?.id
    if (!giphyId) {
        console.error('unshuffled gif search had no clip', body.data?.length ?? 0)
        return gifResponse(null)
    }

    const { data: saved, error: saveError } = await admin
        .from('unshuffled_songs')
        .update({ giphy_id: giphyId })
        .eq('id', data.id)
        .is('giphy_id', null)
        .select('giphy_id')
        .maybeSingle<{ giphy_id: string | null }>()

    if (saveError) {
        console.error('unshuffled gif save failed', saveError.message)
        return gifResponse(null)
    }
    if (saved?.giphy_id) return gifResponse(saved.giphy_id)

    const { data: current } = await admin
        .from('unshuffled_songs')
        .select('giphy_id')
        .eq('id', data.id)
        .maybeSingle<{ giphy_id: string | null }>()

    return gifResponse(current?.giphy_id ?? null)
}
