export const DATABASE_CHOICE_COOKIE = 'idolguessr-db'

export type DatabaseChoice = 'test' | 'production'

const PRODUCTION_SITE_HOSTS = new Set(['idolguessr.fun', 'www.idolguessr.fun'])
const DEFAULT_SWITCH_HOSTS = ['j390jefj890wef.vercel.app']
const PRODUCTION_DATABASE_HOST = 'j390jefj890wef.vercel.app'

export function normalizeHostname(value: string | null | undefined): string | null {
    if (!value) return null
    const trimmed = value.trim().toLowerCase()
    if (!trimmed) return null
    try {
        if (trimmed.includes('://')) return new URL(trimmed).hostname
    } catch {
        return null
    }
    return trimmed.split(':')[0] || null
}

export function isProductionSiteHost(hostname: string | null | undefined): boolean {
    const host = normalizeHostname(hostname)
    return host != null && PRODUCTION_SITE_HOSTS.has(host)
}

export function databaseSwitchHosts(
    raw = process.env.NEXT_PUBLIC_DATABASE_SWITCH_HOSTS
): string[] {
    const source = raw?.trim() ? raw : DEFAULT_SWITCH_HOSTS.join(',')
    const hosts = source
        .split(',')
        .map((part) => normalizeHostname(part))
        .filter((host): host is string => Boolean(host))
        .filter((host) => !PRODUCTION_SITE_HOSTS.has(host))
    return [...new Set(hosts)]
}

export function isDatabaseSwitchHost(
    hostname: string | null | undefined,
    rawHosts?: string
): boolean {
    const host = normalizeHostname(hostname)
    if (!host || PRODUCTION_SITE_HOSTS.has(host)) return false
    return databaseSwitchHosts(rawHosts).includes(host)
}

export function parseDatabaseChoice(
    value: string | null | undefined
): DatabaseChoice | null {
    if (value === 'test' || value === 'production') return value
    return null
}

export function readCookieValue(
    cookieHeader: string | null | undefined,
    name: string
): string | null {
    if (!cookieHeader) return null
    const parts = cookieHeader.split(';')
    for (const part of parts) {
        const trimmed = part.trim()
        if (!trimmed.startsWith(`${name}=`)) continue
        const raw = trimmed.slice(name.length + 1)
        try {
            return decodeURIComponent(raw)
        } catch {
            return raw
        }
    }
    return null
}

export function hostnameFromHostHeader(
    hostHeader: string | null | undefined,
    forwardedHost?: string | null
): string | null {
    return normalizeHostname(hostHeader) ?? normalizeHostname(forwardedHost)
}

function isProductionDatabaseHost(value: string | undefined): boolean {
    return value?.includes('j390jefj890wef') ?? false
}

export function defaultUsesTestDatabaseFromEnv(hostname?: string | null): boolean {
    if (
        isProductionDatabaseHost(process.env.VERCEL_URL) ||
        isProductionDatabaseHost(process.env.VERCEL_BRANCH_URL) ||
        isProductionDatabaseHost(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
        hostname === PRODUCTION_DATABASE_HOST
    ) {
        return false
    }

    const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
    if (vercelEnv) return vercelEnv !== 'production'
    return process.env.NODE_ENV !== 'production'
}

export function usesTestDatabaseFromRequest(request: {
    headers: { get(name: string): string | null }
    cookies: { get(name: string): { value: string } | undefined }
}): boolean {
    const hostname = hostnameFromHostHeader(
        request.headers.get('host'),
        request.headers.get('x-forwarded-host')
    )
    return resolveUsesTestDatabase({
        hostname,
        cookieValue: request.cookies.get(DATABASE_CHOICE_COOKIE)?.value ?? null,
        fallback: defaultUsesTestDatabaseFromEnv(hostname),
    })
}

export function resolveUsesTestDatabase(input: {
    hostname: string | null | undefined
    cookieHeader?: string | null
    cookieValue?: string | null
    fallback?: boolean
    switchHosts?: string
}): boolean {
    const hostname = normalizeHostname(input.hostname)
    if (isProductionSiteHost(hostname)) return false

    if (isDatabaseSwitchHost(hostname, input.switchHosts)) {
        const choice =
            parseDatabaseChoice(input.cookieValue) ??
            parseDatabaseChoice(
                readCookieValue(input.cookieHeader, DATABASE_CHOICE_COOKIE)
            )
        return choice === 'test'
    }

    return input.fallback ?? defaultUsesTestDatabaseFromEnv(hostname)
}

export function databaseChoiceCookie(choice: DatabaseChoice): string {
    const secure =
        typeof window !== 'undefined' && window.location.protocol === 'https:'
            ? '; secure'
            : ''
    return `${DATABASE_CHOICE_COOKIE}=${choice}; path=/; max-age=31536000; samesite=lax${secure}`
}
