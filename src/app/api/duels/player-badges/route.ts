import { NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
    const supabase = await createServerSupabase()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
    }

    const body = (await request.json().catch(() => null)) as { ids?: unknown } | null
    const ids = Array.isArray(body?.ids)
        ? [...new Set(body.ids.filter((id): id is string => typeof id === 'string' && id.length > 0))].slice(0, 20)
        : []

    const badges: Record<string, Array<{ id: string; slug: string; label: string; color: string }>> = {}
    for (const id of ids) badges[id] = []
    if (ids.length === 0) return NextResponse.json({ badges })

    const admin = await createAdminSupabase()
    const { data, error } = await admin
        .from('player_badges')
        .select('user_id, badges!inner(id, slug, label, color)')
        .in('user_id', ids)

    if (error) {
        return NextResponse.json({ badges })
    }

    for (const row of data ?? []) {
        const userId = typeof row.user_id === 'string' ? row.user_id : null
        const badge = row.badges as
            | { id: string; slug: string; label: string; color: string }
            | { id: string; slug: string; label: string; color: string }[]
            | null
        if (!userId || !badge) continue
        const awards = Array.isArray(badge) ? badge : [badge]
        badges[userId] = [...(badges[userId] ?? []), ...awards]
    }

    return NextResponse.json({ badges })
}
