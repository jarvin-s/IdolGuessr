import { cookies, headers } from 'next/headers'
import {
    DATABASE_CHOICE_COOKIE,
    defaultUsesTestDatabaseFromEnv,
    hostnameFromHostHeader,
    isDatabaseSwitchHost,
    isProductionSiteHost,
    resolveUsesTestDatabase,
} from '@/lib/supabase/databaseChoice'
import {
    imageCdnUrlFor,
    supabaseAnonKeyFor,
    supabaseUrlFor,
} from '@/lib/supabase/env'
import { bindUsesTestDatabase } from '@/lib/supabase/requestChoice'

export async function usesTestDatabaseServer(): Promise<boolean> {
    if (process.env.NEXT_PUBLIC_VERCEL_ENV === 'production') {
        bindUsesTestDatabase(false)
        return false
    }

    try {
        const headerStore = await headers()
        const hostname = hostnameFromHostHeader(
            headerStore.get('host'),
            headerStore.get('x-forwarded-host')
        )
        if (isProductionSiteHost(hostname)) {
            bindUsesTestDatabase(false)
            return false
        }

        const fallback = defaultUsesTestDatabaseFromEnv(hostname)
        if (!isDatabaseSwitchHost(hostname)) {
            bindUsesTestDatabase(fallback)
            return fallback
        }

        const cookieStore = await cookies()
        const useTest = resolveUsesTestDatabase({
            hostname,
            cookieValue: cookieStore.get(DATABASE_CHOICE_COOKIE)?.value ?? null,
            fallback,
        })
        bindUsesTestDatabase(useTest)
        return useTest
    } catch {
        const fallback = defaultUsesTestDatabaseFromEnv()
        bindUsesTestDatabase(fallback)
        return fallback
    }
}

export async function supabaseUrlServer(): Promise<string> {
    return supabaseUrlFor(await usesTestDatabaseServer())
}

export async function supabaseAnonKeyServer(): Promise<string> {
    return supabaseAnonKeyFor(await usesTestDatabaseServer())
}

export async function imageCdnUrlServer(): Promise<string | null> {
    return imageCdnUrlFor(await usesTestDatabaseServer())
}
