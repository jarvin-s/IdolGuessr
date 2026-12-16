'use client'

import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import posthog from 'posthog-js'
import {
    GOOGLE_SIGN_IN_RETRY_KEY,
    clearExistingGoogleRetry,
    existingGoogleRecovery,
} from '@/lib/identityLinkError'
import { ensureBrowserSession, setAccountId, supabase } from '@/lib/supabase'
import {
    getProfile,
    importLegacyProgress,
    refreshOverview,
    signInWithGoogle,
    signOutToGuest,
    subscribePlayer,
    type PlayerProfile,
} from '@/lib/player'
import { claimAccountFeedbackTickets } from '@/utils/feedbackTickets'

interface AuthContextValue {
    ready: boolean
    profile: PlayerProfile | null
    isGuest: boolean
    signInNotice: string | null
    clearSignInNotice: () => void
    signInWithGoogle: () => Promise<void>
    signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
    ready: false,
    profile: null,
    isGuest: true,
    signInNotice: null,
    clearSignInNotice: () => {},
    signInWithGoogle,
    signOut: async () => {},
})

const GOOGLE_SIGN_IN_STOPPED =
    'Google did not open your account. Press Continue with Google to sign in.'

// Survives a React strict-mode remount so the recovery only starts once.
let googleRecoveryArmed = false

const posthogConfigured = Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
        process.env.NEXT_PUBLIC_POSTHOG_HOST
)

function openSignInPage(router: ReturnType<typeof useRouter>) {
    if (window.location.pathname === '/sign-in') {
        window.history.replaceState(null, '', '/sign-in')
        return
    }
    router.replace('/sign-in')
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const router = useRouter()
    const [ready, setReady] = useState(false)
    const [profile, setProfile] = useState<PlayerProfile | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [signInNotice, setSignInNotice] = useState<string | null>(null)

    useEffect(() => {
        if (profile?.is_anonymous === false) {
            clearExistingGoogleRetry()
            setSignInNotice(null)
        }
    }, [profile])

    useEffect(() => {
        const decision = existingGoogleRecovery(
            window.location.href,
            sessionStorage.getItem(GOOGLE_SIGN_IN_RETRY_KEY) === '1'
        )
        if (decision === 'ignore' || googleRecoveryArmed) return
        googleRecoveryArmed = true
        if (decision === 'stop') {
            setSignInNotice(GOOGLE_SIGN_IN_STOPPED)
            openSignInPage(router)
            return
        }

        sessionStorage.setItem(GOOGLE_SIGN_IN_RETRY_KEY, '1')
        void (async () => {
            try {
                const { data } = await supabase.auth.getUser()
                if (data.user && data.user.is_anonymous === false) {
                    clearExistingGoogleRetry()
                    const url = new URL(window.location.href)
                    url.searchParams.delete('error')
                    url.searchParams.delete('error_code')
                    url.searchParams.delete('error_description')
                    url.searchParams.delete('auth')
                    url.hash = ''
                    window.history.replaceState(
                        null,
                        '',
                        `${url.pathname}${url.search}`
                    )
                    return
                }
                await signInWithGoogle()
            } catch {
                sessionStorage.removeItem(GOOGLE_SIGN_IN_RETRY_KEY)
                googleRecoveryArmed = false
                setSignInNotice(GOOGLE_SIGN_IN_STOPPED)
                openSignInPage(router)
            }
        })()
    }, [router])

    useEffect(() => {
        let cancelled = false
        const sync = () => setProfile(getProfile())
        const unsubscribe = subscribePlayer(sync)

        const boot = async () => {
            const session = await ensureBrowserSession()
            const user = session?.user ?? null
            if (!user) {
                if (!cancelled) {
                    setError('Could not start a guest session')
                    setReady(true)
                }
                return
            }
            setAccountId(user?.id ?? null)
            await refreshOverview()
            if (posthogConfigured && user && !user.is_anonymous) {
                const profile = getProfile()
                posthog.identify(user.id, {
                    ...(user.email ? { email: user.email } : {}),
                    ...(profile?.nickname
                        ? { nickname: profile.nickname }
                        : {}),
                })
            }
            await importLegacyProgress()
            await claimAccountFeedbackTickets()
            if (!cancelled) {
                setProfile(getProfile())
                setReady(true)
            }
        }

        void boot()
        return () => {
            cancelled = true
            unsubscribe()
        }
    }, [])

    const signOut = async () => {
        if (posthogConfigured) posthog.reset()
        await signOutToGuest()
    }

    if (!ready) {
        return (
            <div className='flex min-h-screen items-center justify-center text-sm text-gray-500 dark:text-zinc-400'>
                Loading IdolGuessr…
            </div>
        )
    }

    return (
        <AuthContext.Provider
            value={{
                ready,
                profile,
                isGuest: profile?.is_anonymous !== false,
                signInNotice,
                clearSignInNotice: () => setSignInNotice(null),
                signInWithGoogle,
                signOut,
            }}
        >
            {error ? (
                <p className='bg-amber-50 px-4 py-2 text-center text-sm text-amber-900'>
                    Sign-in is unavailable right now. Anonymous accounts need to be turned on for this project.
                </p>
            ) : null}
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    return useContext(AuthContext)
}
