const PRODUCTION_DATABASE_HOST = 'j390jefj890wef.vercel.app'

function isProductionDatabaseHost(value: string | undefined): boolean {
    return value?.includes('j390jefj890wef') ?? false
}

export function usesTestDatabase(): boolean {
    if (
        isProductionDatabaseHost(process.env.VERCEL_URL) ||
        isProductionDatabaseHost(process.env.VERCEL_BRANCH_URL) ||
        isProductionDatabaseHost(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
        (typeof window !== 'undefined' &&
            window.location.hostname === PRODUCTION_DATABASE_HOST)
    ) {
        return false
    }

    const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
    if (vercelEnv) return vercelEnv !== 'production'
    return process.env.NODE_ENV !== 'production'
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
