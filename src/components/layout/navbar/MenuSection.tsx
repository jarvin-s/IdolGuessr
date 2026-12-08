import type { ReactNode } from 'react'

export default function MenuSection({
    title,
    tone = 'plain',
    children,
}: {
    title: string
    tone?: 'plain' | 'muted'
    children: ReactNode
}) {
    const surface =
        tone === 'muted'
            ? 'border-gray-200 bg-[#f3f3f3] dark:border-zinc-700 dark:bg-zinc-800'
            : 'border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-950'

    return (
        <section className='mt-6'>
            <p className='mx-0.5 mb-[10px] text-[13px] font-semibold tracking-[1.8px] text-gray-500 uppercase dark:text-zinc-400'>
                {title}
            </p>
            <div
                className={`divide-y divide-gray-200 overflow-hidden rounded-2xl border dark:divide-zinc-700 ${surface}`}
            >
                {children}
            </div>
        </section>
    )
}
