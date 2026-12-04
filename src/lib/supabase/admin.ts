import { createClient } from '@supabase/supabase-js'
import { supabaseUrl } from '@/lib/supabase/env'

function useTestDatabase(): boolean {
    const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
    if (vercelEnv) return vercelEnv !== 'production'
    return process.env.NODE_ENV !== 'production'
}

function serviceRoleKey(): string {
    const value = useTestDatabase()
        ? process.env.SUPABASE_SERVICE_ROLE_KEY_TEST || process.env.SUPABASE_SERVICE_ROLE_KEY
        : process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!value) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
    return value
}

export function createAdminSupabase() {
    if (typeof window !== 'undefined') {
        throw new Error('The admin client is server-only')
    }
    return createClient(supabaseUrl(), serviceRoleKey(), {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    })
}
