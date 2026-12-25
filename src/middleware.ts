import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
    const { pathname, searchParams } = request.nextUrl

    if (pathname === '/infinite') {
        const url = request.nextUrl.clone()
        url.pathname = '/visual/infinite'
        return NextResponse.redirect(url, 308)
    }

    if (pathname === '/song' || pathname.startsWith('/song/')) {
        const url = request.nextUrl.clone()
        url.pathname = pathname.replace(/^\/song/, '/encore')
        return NextResponse.redirect(url, 308)
    }

    if (pathname === '/join' || pathname === '/duels' || pathname === '/party') {
        const code = searchParams.get('code')?.trim().toUpperCase()
        if (code || pathname === '/join') {
            const url = request.nextUrl.clone()
            url.pathname = code ? `/party/${encodeURIComponent(code)}` : '/party'
            url.search = ''
            return NextResponse.redirect(url)
        }
    }

    const legacyLobby = pathname.match(/^\/duels\/([^/]+)$/)
    if (legacyLobby && legacyLobby[1] !== 'match') {
        const url = request.nextUrl.clone()
        url.pathname = `/party/${encodeURIComponent(legacyLobby[1].toUpperCase())}`
        return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/api/')) {
        return NextResponse.next()
    }

    if (pathname.match(/^\/(privacy-policy|faq|changelog|sign-in)/)) {
        return NextResponse.next()
    }

    if (
        request.headers.get('x-middleware-prefetch') === '1' ||
        request.headers.get('purpose') === 'prefetch'
    ) {
        return NextResponse.next()
    }

    return updateSession(request)
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|images/|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf)$).*)',
    ],
}
