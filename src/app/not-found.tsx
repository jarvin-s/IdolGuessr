import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
    title: 'Page not found',
    robots: {
        index: false,
        follow: false,
    },
}

export default function NotFound() {
    return (
        <div className='flex min-h-screen items-center justify-center bg-white px-6 text-black dark:bg-zinc-950 dark:text-zinc-100'>
            <div className='max-w-md text-center'>
                <h1 className='text-2xl font-bold'>Page not found</h1>
                <p className='mt-2 text-zinc-600 dark:text-zinc-400'>
                    This page does not exist or may have moved.
                </p>
                <Link
                    href='/'
                    className='mt-6 inline-flex cursor-pointer rounded-full bg-pink-600 px-5 py-2.5 font-bold text-white'
                >
                    Back to IdolGuessr
                </Link>
            </div>
        </div>
    )
}
