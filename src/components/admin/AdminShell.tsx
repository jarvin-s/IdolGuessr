'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import localFont from 'next/font/local'
import posthog from 'posthog-js'
import type { Session } from '@supabase/supabase-js'
import {
    checkIsAdmin,
    signInAdmin,
    signOutAdmin,
    supabase,
} from '@/lib/supabase'
import ThemeToggle from '@/components/theme/ThemeToggle'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

type AuthState = 'loading' | 'signed-out' | 'unauthorized' | 'admin'

const posthogConfigured = Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
        process.env.NEXT_PUBLIC_POSTHOG_HOST
)

const NAV = [
    {
        href: '/admin',
        label: 'Overview',
        icon: GridIcon,
        match: (pathname: string) => pathname === '/admin',
    },
    {
        href: '/admin/tickets',
        label: 'Tickets',
        icon: InboxIcon,
        match: (pathname: string) => pathname.startsWith('/admin/tickets'),
    },
    {
        href: '/admin/announcements',
        label: 'Announcements',
        icon: MegaphoneIcon,
        match: (pathname: string) =>
            pathname.startsWith('/admin/announcements'),
    },
    {
        href: '/admin/surveys',
        label: 'Surveys',
        icon: PollIcon,
        match: (pathname: string) => pathname.startsWith('/admin/surveys'),
    },
    {
        href: '/admin/ad-ideas',
        label: 'Ad ideas',
        icon: FrameIcon,
        match: (pathname: string) => pathname.startsWith('/admin/ad-ideas'),
    },
] as const

export default function AdminShell({
    children,
}: {
    children: React.ReactNode
}) {
    const pathname = usePathname()
    const [session, setSession] = useState<Session | null | undefined>(
        undefined
    )
    const [authState, setAuthState] = useState<AuthState>('loading')

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setSession(data.session))
        const { data } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                setSession(newSession)
            }
        )
        return () => data.subscription.unsubscribe()
    }, [])

    const userId =
        session === undefined ? undefined : (session?.user.id ?? null)

    useEffect(() => {
        if (userId === undefined) return
        if (!userId) {
            setAuthState('signed-out')
            return
        }
        setAuthState('loading')
        let cancelled = false
        checkIsAdmin()
            .then((isAdmin) => {
                if (!cancelled) setAuthState(isAdmin ? 'admin' : 'unauthorized')
            })
            .catch(() => {
                if (!cancelled) setAuthState('unauthorized')
            })
        return () => {
            cancelled = true
        }
    }, [userId])

    const handleSignOut = async () => {
        if (posthogConfigured) posthog.reset()
        await signOutAdmin()
    }

    const desk = pathname.startsWith('/admin/tickets')

    if (authState !== 'admin') {
        return (
            <main className='flex min-h-dvh flex-col bg-zinc-100 dark:bg-zinc-950'>
                <div className='flex items-center justify-between px-4 py-4 sm:px-8'>
                    <Brand />
                    <ThemeToggle />
                </div>
                <div className='flex flex-1 items-center justify-center px-4 pb-16'>
                    {authState === 'loading' && (
                        <p className='text-sm text-gray-500 dark:text-zinc-400'>
                            Loading...
                        </p>
                    )}
                    {authState === 'signed-out' && <LoginForm />}
                    {authState === 'unauthorized' && (
                        <div className='w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900'>
                            <p className='text-gray-700 dark:text-zinc-300'>
                                Not authorized. This account is not registered
                                as an admin.
                            </p>
                            <button
                                type='button'
                                onClick={() => void handleSignOut()}
                                className='mt-4 cursor-pointer rounded-full bg-zinc-200 px-3 py-1.5 text-sm transition-colors hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                            >
                                Sign out
                            </button>
                        </div>
                    )}
                </div>
            </main>
        )
    }

    return (
        <div className='flex h-dvh overflow-hidden bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100'>
            <aside className='hidden w-60 shrink-0 flex-col border-r border-zinc-200 bg-white md:flex dark:border-zinc-800 dark:bg-zinc-900'>
                <div className='border-b border-zinc-200 px-4 py-5 dark:border-zinc-800'>
                    <Brand />
                </div>
                <nav className='flex flex-1 flex-col gap-1 p-3' aria-label='Admin'>
                    {NAV.map((item) => (
                        <NavLink
                            key={item.href}
                            href={item.href}
                            label={item.label}
                            icon={item.icon}
                            active={item.match(pathname)}
                        />
                    ))}
                </nav>
                <div className='space-y-3 border-t border-zinc-200 p-3 dark:border-zinc-800'>
                    <ThemeToggle />
                    {session?.user.email && (
                        <p className='truncate px-1 text-xs text-zinc-500'>
                            {session.user.email}
                        </p>
                    )}
                    <button
                        type='button'
                        onClick={() => void handleSignOut()}
                        className='w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    >
                        Sign out
                    </button>
                </div>
            </aside>

            <div className='flex min-w-0 flex-1 flex-col'>
                <header className='flex items-center justify-between gap-3 border-b border-zinc-200 bg-white px-3 py-3 md:hidden dark:border-zinc-800 dark:bg-zinc-900'>
                    <Brand />
                    <div className='flex items-center gap-2'>
                        <ThemeToggle />
                        <button
                            type='button'
                            onClick={() => void handleSignOut()}
                            className='cursor-pointer rounded-full bg-zinc-100 px-3 py-1.5 text-sm dark:bg-zinc-800'
                        >
                            Sign out
                        </button>
                    </div>
                </header>
                <nav
                    className='flex gap-1 overflow-x-auto border-b border-zinc-200 bg-white px-3 py-2 md:hidden dark:border-zinc-800 dark:bg-zinc-900'
                    aria-label='Admin'
                >
                    {NAV.map((item) => (
                        <NavLink
                            key={item.href}
                            href={item.href}
                            label={item.label}
                            icon={item.icon}
                            active={item.match(pathname)}
                            compact
                        />
                    ))}
                </nav>
                <div
                    className={
                        desk
                            ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                            : 'min-h-0 flex-1 overflow-auto p-4 sm:p-6'
                    }
                >
                    {children}
                </div>
            </div>
        </div>
    )
}

function Brand() {
    return (
        <div>
            <p
                className={`${proximaNovaBold.className} text-sm tracking-wide uppercase`}
            >
                IdolGuessr
            </p>
            <p className='text-xs text-zinc-500'>Support desk</p>
        </div>
    )
}

function NavLink({
    href,
    label,
    icon: Icon,
    active,
    compact = false,
}: {
    href: string
    label: string
    icon: () => React.ReactElement
    active: boolean
    compact?: boolean
}) {
    return (
        <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-2 rounded-lg text-sm transition-colors ${
                compact ? 'shrink-0 px-3 py-1.5' : 'px-3 py-2'
            } ${
                active
                    ? 'bg-pink-500 text-white'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
        >
            <Icon />
            {label}
        </Link>
    )
}

function GridIcon() {
    return (
        <svg viewBox='0 0 16 16' className='h-4 w-4' fill='none' aria-hidden>
            <path
                d='M2.5 2.5h4v4h-4v-4Zm7 0h4v4h-4v-4Zm-7 7h4v4h-4v-4Zm7 0h4v4h-4v-4Z'
                stroke='currentColor'
                strokeWidth='1.4'
            />
        </svg>
    )
}

function InboxIcon() {
    return (
        <svg viewBox='0 0 16 16' className='h-4 w-4' fill='none' aria-hidden>
            <path
                d='M2.5 9.5 4 3.5h8l1.5 6M2.5 9.5h3l1 2h3l1-2h3M2.5 9.5V12.5h11V9.5'
                stroke='currentColor'
                strokeWidth='1.4'
                strokeLinejoin='round'
            />
        </svg>
    )
}

function MegaphoneIcon() {
    return (
        <svg viewBox='0 0 16 16' className='h-4 w-4' fill='none' aria-hidden>
            <path
                d='M3 7.5v2l8 3V4.5L3 7.5Z'
                stroke='currentColor'
                strokeWidth='1.4'
                strokeLinejoin='round'
            />
            <path
                d='M6 10.2c0 1.2-.6 2.3-1.5 2.3S3 11.4 3 10.2'
                stroke='currentColor'
                strokeWidth='1.4'
            />
        </svg>
    )
}

function PollIcon() {
    return (
        <svg viewBox='0 0 16 16' className='h-4 w-4' fill='none' aria-hidden>
            <path
                d='M3 13.5V9M6.5 13.5V4.5M10 13.5V7.5M13.5 13.5V6'
                stroke='currentColor'
                strokeWidth='1.4'
                strokeLinecap='round'
            />
        </svg>
    )
}

function FrameIcon() {
    return (
        <svg viewBox='0 0 16 16' className='h-4 w-4' fill='none' aria-hidden>
            <rect
                x='2.5'
                y='3.5'
                width='11'
                height='9'
                rx='1.4'
                stroke='currentColor'
                strokeWidth='1.4'
            />
            <path
                d='M2.5 10.5 6 7.5l2.2 2 2.3-2.8 3 3.8'
                stroke='currentColor'
                strokeWidth='1.4'
                strokeLinejoin='round'
            />
        </svg>
    )
}

function LoginForm() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setError(null)
        try {
            await signInAdmin(email.trim(), password)
            const { data } = await supabase.auth.getUser()
            const user = data.user
            if (posthogConfigured && user && !user.is_anonymous) {
                posthog.identify(user.id, {
                    ...(user.email ? { email: user.email } : {}),
                })
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Sign in failed')
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className='w-full max-w-sm space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900'
        >
            <div>
                <h1 className={`${proximaNovaBold.className} text-lg uppercase`}>
                    Sign in
                </h1>
                <p className='mt-1 text-sm text-zinc-500'>
                    Admin access for tickets, announcements, and surveys.
                </p>
            </div>
            <input
                type='email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder='Email'
                autoComplete='email'
                required
                className='w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base focus:border-transparent focus:ring-2 focus:ring-pink-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:focus:ring-pink-400'
            />
            <input
                type='password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder='Password'
                autoComplete='current-password'
                required
                className='w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base focus:border-transparent focus:ring-2 focus:ring-pink-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:focus:ring-pink-400'
            />
            {error && <p className='text-sm text-red-600'>{error}</p>}
            <button
                type='submit'
                disabled={isSubmitting}
                className='w-full cursor-pointer rounded-full bg-pink-500 px-4 py-2 font-medium text-white transition-colors hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-pink-400'
            >
                {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
        </form>
    )
}
