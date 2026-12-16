# Prompt history

## 2026-12-16 — Hotfix: returning Google users stuck as guests

URGENT hotfix for IdolGuessr. Branch off `production` (dev is production minus 3 commits). Open a PR into `production`. Do not merge. Also note in the PR that production should be merged back into dev afterwards.

Bug: returning Google users who sign out get a guest session (`signOutToGuest()` in src/lib/player.ts calls signOut then signInAnonymously). When they press Continue with Google, `signInWithGoogle` calls `supabase.auth.linkIdentity` because the user is anonymous. Manual linking is enabled in Supabase, so linking starts the Google redirect, then Supabase fails at its callback with 422 `identity_already_exists` ("Identity is already linked to another user") and redirects back to our `/auth/callback` with error params and no `code`. `src/app/auth/callback/route.ts` ignores error/error_code/error_description, sends them to `/sign-in?auth=error`, and they stay a guest. 61 such errors since 15 Dec 23:28 CET.

Fix (keep manual linking working for new users, so brand-new guests still link and keep their user id/progress):

1. `src/lib/player.ts`: add next to `signInWithGoogle` (around L1108):

```ts
export async function signInWithGoogleExisting() {
    await stashGuestMerge() // re-issues ig_merge_code if still a guest
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirect() },
    })
    if (error) throw error
}
```

Use the same redirect helper/options the existing fallback in `signInWithGoogle` uses (L1119-1123); adapt names to whatever exists. Leave `signInWithGoogle` itself unchanged.

2. `src/app/auth/callback/route.ts`: at the top of GET, before the `code` handling:

```ts
const errorCode = searchParams.get('error_code')
const errorDesc = searchParams.get('error_description') ?? ''
if (errorCode === 'identity_already_exists' || /already linked to another user/i.test(errorDesc)) {
    return NextResponse.redirect(`${origin}/sign-in?auth=existing`)
}
```

Do NOT clear the `ig_merge_code` cookie there; the merge must still run on the retry.

3. `src/app/sign-in/page.tsx` effect around L88-93: handle both query and hash (Supabase may put errors in the fragment):

```ts
const params = new URLSearchParams(window.location.search)
const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
const existing = params.get('auth') === 'existing' ||
    hash.get('error_code') === 'identity_already_exists' ||
    /already linked to another user/i.test(hash.get('error_description') ?? '')
if (existing && !sessionStorage.getItem('ig-existing-retry')) {
    sessionStorage.setItem('ig-existing-retry', '1') // loop guard
    setPending('google')
    void signInWithGoogleExisting().catch((err) => {
        setError(errorText(err, 'Could not open Google.')); setPending(null)
    })
    return
}
if (params.get('auth') === 'error' || hash.get('error')) setError('That sign-in link did not work. Try again.')
```

Adapt to the existing state setters/helpers in that file. Clear `ig-existing-retry` from sessionStorage once the user is signed in as a non-guest (e.g. in the effect around L84-86). If the guard is already set and we land on existing again, show a clear error instead of looping.

4. Don't touch the email sign-in path (emailTaken -> signInWithOtp already handles existing accounts).

Constraints: don't change database functions or Supabase settings. Keep the change minimal. Run typecheck, lint and existing tests and make sure they pass. Add a unit test if there is a natural place for the error-detection helper (consider extracting `isIdentityAlreadyLinkedError(code, desc)` into a small lib file with a test).

In the PR description, include verification steps:

- Existing Google account -> sign out (becomes guest) -> Continue with Google -> lands on /profile as the original account (same user id and nickname); guest streaks merged via merge_guest_into; ig_merge_code cleared.
- Brand-new Google account from a fresh guest with progress -> links (identity_linked), same user id, progress kept, no extra bounce.
- No repeated 422 loops in auth logs.
- Email sign-in for an existing email from a guest still works.

Report back the PR URL, the files changed, and test/typecheck/lint results.
