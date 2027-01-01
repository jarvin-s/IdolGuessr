import { NextResponse } from 'next/server'
import {
    AVATAR_MAX_BYTES,
    avatarBytesMatch,
    avatarKind,
    type AvatarExt,
} from '@/lib/avatarFile'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const EXTENSIONS: AvatarExt[] = ['jpg', 'png', 'webp']

export async function POST(request: Request) {
    const supabase = await createServerSupabase()
    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
    }

    const form = await request.formData().catch(() => null)
    const file = form?.get('file')
    if (!(file instanceof File)) {
        return NextResponse.json({ error: 'file_missing' }, { status: 400 })
    }
    if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) {
        return NextResponse.json({ error: 'file_too_large' }, { status: 400 })
    }

    const kind = avatarKind(file.name, file.type)
    if (!kind) {
        return NextResponse.json({ error: 'unsupported_type' }, { status: 400 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.byteLength > AVATAR_MAX_BYTES || !avatarBytesMatch(kind.ext, bytes)) {
        return NextResponse.json({ error: 'unsupported_type' }, { status: 400 })
    }

    const admin = await createAdminSupabase()
    const path = `${user.id}.${kind.ext}`
    const { error: uploadError } = await admin.storage.from('avatars').upload(path, Buffer.from(bytes), {
        contentType: kind.mime,
        upsert: true,
        cacheControl: '3600',
    })
    if (uploadError) {
        return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
    }

    const leftovers = EXTENSIONS.filter((ext) => ext !== kind.ext).map(
        (ext) => `${user.id}.${ext}`
    )
    await admin.storage.from('avatars').remove(leftovers)

    const { data: stored } = admin.storage.from('avatars').getPublicUrl(path)
    const avatarUrl = `${stored.publicUrl}?v=${Date.now()}`
    const { data: updated, error: updateError } = await admin
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', user.id)
        .select('id')
    if (updateError) {
        return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
    }
    if (!updated?.length) {
        const { error: insertError } = await admin
            .from('profiles')
            .insert({ id: user.id, avatar_url: avatarUrl })
        if (insertError) {
            return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
        }
    }

    return NextResponse.json({ avatar_url: avatarUrl })
}
