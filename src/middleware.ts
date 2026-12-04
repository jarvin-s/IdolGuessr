import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl
    
    if (pathname.startsWith('/api/')) {
        return NextResponse.next()
    }
    
    if (pathname.match(/^\/(privacy-policy|faq|changelog|sign-in)/)) {
        return NextResponse.next()
    }
    
    if (request.headers.get('x-middleware-prefetch') === '1' || 
        request.headers.get('purpose') === 'prefetch') {
        return NextResponse.next()
    }
    
    return updateSession(request)
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|images/|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf)$).*)',
    ],
}
