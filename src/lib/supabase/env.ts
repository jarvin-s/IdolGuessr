import {
    DATABASE_CHOICE_COOKIE,
    defaultUsesTestDatabaseFromEnv,
    readCookieValue,
    resolveUsesTestDatabase,
} from '@/lib/supabase/databaseChoice'

function boundUsesTestDatabase(): boolean | undefined {
    if (typeof window !== 'undefined') return undefined
    const reader = (
        globalThis as typeof globalThis & {
            __idolguessrReadBoundUsesTestDatabase?: () => boolean | undefined
        }
    ).__idolguessrReadBoundUsesTestDatabase
    return reader?.()
}

export function usesTestDatabase(): boolean {
    if (typeof window !== 'undefined') {
        return resolveUsesTestDatabase({
            hostname: window.location.hostname,
            cookieValue: readCookieValue(
                document.cookie,
                DATABASE_CHOICE_COOKIE
            ),
        })
    }

    const bound = boundUsesTestDatabase()
    if (typeof bound === 'boolean') return bound
    return defaultUsesTestDatabaseFromEnv()
}

function fromTestOrProduction(
    testValue: string | undefined,
    productionValue: string | undefined,
    productionName: string
): string {
    if (usesTestDatabase() && testValue) return testValue
    if (!productionValue) throw new Error(`${productionName} is not set`)
    return productionValue
}

export function supabaseUrl(): string {
    return fromTestOrProduction(
        process.env.NEXT_PUBLIC_SUPABASE_URL_TEST,
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        'NEXT_PUBLIC_SUPABASE_URL'
    )
}

export function supabaseAnonKey(): string {
    return fromTestOrProduction(
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_TEST,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    )
}

export function imageCdnUrl(): string | null {
    const value = usesTestDatabase()
        ? process.env.NEXT_PUBLIC_IMAGE_CDN_URL_TEST
        : process.env.NEXT_PUBLIC_IMAGE_CDN_URL
    const trimmed = value?.trim().replace(/\/+$/, '')
    return trimmed || null
}

export function supabaseUrlFor(useTest: boolean): string {
    if (useTest && process.env.NEXT_PUBLIC_SUPABASE_URL_TEST) {
        return process.env.NEXT_PUBLIC_SUPABASE_URL_TEST
    }
    const productionValue = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!productionValue) throw new Error('NEXT_PUBLIC_SUPABASE_URL is not set')
    return productionValue
}

export function supabaseAnonKeyFor(useTest: boolean): string {
    if (useTest && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_TEST) {
        return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_TEST
    }
    const productionValue = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!productionValue) {
        throw new Error('NEXT_PUBLIC_SUPABASE_ANON_KEY is not set')
    }
    return productionValue
}

export function imageCdnUrlFor(useTest: boolean): string | null {
    const value = useTest
        ? process.env.NEXT_PUBLIC_IMAGE_CDN_URL_TEST
        : process.env.NEXT_PUBLIC_IMAGE_CDN_URL
    const trimmed = value?.trim().replace(/\/+$/, '')
    return trimmed || null
}
