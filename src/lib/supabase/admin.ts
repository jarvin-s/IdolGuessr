import { createClient } from '@supabase/supabase-js'
import { supabaseUrl } from '@/lib/supabase/env'

function isTestDatabase(): boolean {
    const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
    if (vercelEnv) return vercelEnv !== 'production'
    return process.env.NODE_ENV !== 'production'
}

function serviceRoleKey(): string {
    if (isTestDatabase()) {
        const testKey = process.env.SUPABASE_SERVICE_ROLE_KEY_TEST
        if (!testKey) {
            throw new Error(
                'SUPABASE_SERVICE_ROLE_KEY_TEST is not set. Local dev uses the test database, and the production service role key will not work there.'
            )
        }
        return testKey
    }
    const value = process.env.SUPABASE_SERVICE_ROLE_KEY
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
