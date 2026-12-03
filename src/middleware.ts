import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
    const { pathname, searchParams } = request.nextUrl
    if (pathname === '/join' || pathname === '/duels') {
        const code = searchParams.get('code')?.trim().toUpperCase()
        if (code) {
            const url = request.nextUrl.clone()
            url.pathname = `/duels/${encodeURIComponent(code)}`
            url.search = ''
            return NextResponse.redirect(url)
        }
    }
    return updateSession(request)
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
    ],
}
