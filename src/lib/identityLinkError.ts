export const EXISTING_GOOGLE_RETRY_KEY = 'ig-existing-retry'
export const GOOGLE_SIGN_IN_RETRY_KEY = 'ig-google-account-retry'

export function isIdentityAlreadyLinkedError(
    code: string | null | undefined,
    description: string | null | undefined
) {
    return (
        code === 'identity_already_exists' ||
        /already linked to another user/i.test(description ?? '')
    )
}

// `start` sends the browser through Google sign-in. `stop` means that
// attempt already ran and came back with the same error.
export function existingGoogleRecovery(
    href: string,
    alreadyTried: boolean
): 'start' | 'stop' | 'ignore' {
    let url: URL
    try {
        url = new URL(href)
    } catch {
        return 'ignore'
    }
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
    const code = url.searchParams.get('error_code') ?? hash.get('error_code')
    const description =
        url.searchParams.get('error_description') ?? hash.get('error_description')
    const recover =
        url.searchParams.get('auth') === 'existing' ||
        isIdentityAlreadyLinkedError(code, description)
    if (!recover) return 'ignore'
    return alreadyTried ? 'stop' : 'start'
}

// The fragment is required. Browsers keep the previous URL fragment when a
// redirect has none, which would leave the Supabase error in the address bar.
export function existingAccountSignInUrl(origin: string) {
    const url = new URL('/sign-in', origin)
    url.searchParams.set('auth', 'existing')
    url.hash = 'go'
    return url.toString()
}

export function clearExistingGoogleRetry() {
    sessionStorage.removeItem(EXISTING_GOOGLE_RETRY_KEY)
    sessionStorage.removeItem(GOOGLE_SIGN_IN_RETRY_KEY)
}
