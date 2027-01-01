import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import {
    supabaseAnonKeyServer,
    supabaseUrlServer,
} from '@/lib/supabase/env.server'

export async function createServerSupabase() {
    const cookieStore = await cookies()
    const [url, anonKey] = await Promise.all([
        supabaseUrlServer(),
        supabaseAnonKeyServer(),
    ])
    return createServerClient(url, anonKey, {
        cookies: {
            getAll() {
                return cookieStore.getAll()
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) => {
                        cookieStore.set(name, value, options)
                    })
                } catch {
                    // Server Components cannot always write cookies. Middleware refreshes the session.
                }
            },
        },
    })
}
