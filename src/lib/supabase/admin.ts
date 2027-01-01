import { createClient } from '@supabase/supabase-js'
import { supabaseUrlFor } from '@/lib/supabase/env'
import { usesTestDatabaseServer } from '@/lib/supabase/env.server'

function serviceRoleKey(useTest: boolean): string {
    if (useTest) {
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

export async function createAdminSupabase() {
    if (typeof window !== 'undefined') {
        throw new Error('The admin client is server-only')
    }
    const useTest = await usesTestDatabaseServer()
    return createClient(supabaseUrlFor(useTest), serviceRoleKey(useTest), {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    })
}
