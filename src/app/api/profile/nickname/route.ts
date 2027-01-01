import { NextResponse } from 'next/server'
import { nicknameBlocked } from '@/lib/nickname/matcher'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function errorCode(error: { message?: string; details?: string; hint?: string } | null) {
    const text = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ')
    const code = text.match(/[a-z]+(?:_[a-z]+)+/)
    return code?.[0] ?? 'nickname_failed'
}

export async function POST(request: Request) {
    const supabase = await createServerSupabase()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
    }

    const body = (await request.json().catch(() => null)) as { nickname?: unknown } | null
    const nickname = typeof body?.nickname === 'string' ? body.nickname.trim() : ''
    if (nicknameBlocked(nickname)) {
        return NextResponse.json({ error: 'nickname_blocked' }, { status: 400 })
    }

    const admin = await createAdminSupabase()
    const { error } = await admin.rpc('_set_nickname', {
        p_uid: user.id,
        p_nickname: nickname,
    })
    if (error) {
        const code = errorCode(error)
        const status = code === 'not_authenticated' || code === 'sign_in_required' ? 401 : 400
        return NextResponse.json({ error: code }, { status })
    }

    return NextResponse.json({ ok: true })
}
