import { NextResponse } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const CREATOR_EMAIL = 'idolguessr@gmail.com'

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

    const admin = await createAdminSupabase()
    const flags: Record<string, boolean> = {}
    await Promise.all(
        ids.map(async (id) => {
            const { data } = await admin.auth.admin.getUserById(id)
            flags[id] = (data.user?.email ?? '').toLowerCase() === CREATOR_EMAIL
        })
    )

    return NextResponse.json({ flags })
}
