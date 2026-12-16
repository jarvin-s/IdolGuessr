export const EXISTING_GOOGLE_RETRY_KEY = 'ig-existing-retry'

export function isIdentityAlreadyLinkedError(
    code: string | null | undefined,
    description: string | null | undefined
) {
    return (
        code === 'identity_already_exists' ||
        /already linked to another user/i.test(description ?? '')
    )
}

export function clearExistingGoogleRetry() {
    sessionStorage.removeItem(EXISTING_GOOGLE_RETRY_KEY)
}
