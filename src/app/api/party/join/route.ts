import { NextResponse } from 'next/server'
import { NICKNAME_PATTERN } from '@/lib/nickname/format'
import { nicknameBlocked } from '@/lib/nickname/matcher'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function errorCode(error: { message?: string; details?: string; hint?: string } | null) {
    const text = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ')
    const code = text.match(/[a-z]+(?:_[a-z]+)+/)
    return code?.[0] ?? 'join_failed'
}

export async function POST(request: Request) {
    const supabase = await createServerSupabase()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
    }

    const body = (await request.json().catch(() => null)) as {
        code?: unknown
        nickname?: unknown
    } | null
    const code = typeof body?.code === 'string' ? body.code.trim() : ''
    const nickname = typeof body?.nickname === 'string' ? body.nickname.trim() : ''
    if (!code) {
        return NextResponse.json({ error: 'lobby_not_found' }, { status: 400 })
    }

    let partyNickname: string | null = null
    if (user.is_anonymous && nickname) {
        if (!NICKNAME_PATTERN.test(nickname)) {
            return NextResponse.json({ error: 'invalid_nickname' }, { status: 400 })
        }
        if (nicknameBlocked(nickname)) {
            return NextResponse.json({ error: 'nickname_blocked' }, { status: 400 })
        }
        partyNickname = nickname
    }

    const { data, error } = await supabase.rpc('join_duel_lobby', {
        p_code: code,
        p_nickname: partyNickname,
    })
    if (error) {
        return NextResponse.json({ error: errorCode(error) }, { status: 400 })
    }

    return NextResponse.json({ lobby: data })
}
