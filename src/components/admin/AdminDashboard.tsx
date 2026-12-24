'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import localFont from 'next/font/local'
import {
    adminListAnnouncements,
    adminListTickets,
    supabase,
    type FeedbackTicket,
    type TicketStatus,
} from '@/lib/supabase'
import TicketList from '@/components/feedback/TicketList'
import { STATUS_LABELS, needsReply } from '@/components/feedback/ticketUi'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

const STATUS_ORDER: TicketStatus[] = [
    'open',
    'in_progress',
    'resolved',
    'closed',
]

export default function AdminDashboard() {
    const router = useRouter()
    const [tickets, setTickets] = useState<FeedbackTicket[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [announcementLive, setAnnouncementLive] = useState<boolean | null>(
        null
    )
    const [announcementTargeted, setAnnouncementTargeted] = useState(false)

    const load = useCallback(async () => {
        try {
            const [rows, announcements] = await Promise.all([
                adminListTickets('all'),
                adminListAnnouncements().catch(() => null),
            ])
            setTickets(rows)
            setAnnouncementLive(
                announcements
                    ? announcements.some((item) => item.is_active)
                    : null
            )
            const live = announcements?.find((item) => item.is_active) ?? null
            setAnnouncementTargeted(Boolean(live?.target_user_id))
            setError(null)
        } catch (err) {
            console.error('Error loading support overview:', err)
            setError('Could not load tickets.')
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void load()
        const channel = supabase
            .channel('admin-feedback-overview')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'feedback_tickets' },
                () => {
                    void load()
                }
            )
            .subscribe()
        return () => {
            void supabase.removeChannel(channel)
        }
    }, [load])

    const waiting = tickets.filter(needsReply).length
    const recent = tickets.slice(0, 8)

    return (
        <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
            <div>
                <h1
                    className={`${proximaNovaBold.className} text-2xl uppercase`}
                >
                    Overview
                </h1>
                <p className='mt-1 text-sm text-zinc-500'>
                    {isLoading
                        ? 'Loading the queue...'
                        : `${tickets.length} ticket${tickets.length === 1 ? '' : 's'}`}
                    {!isLoading && waiting > 0 && (
                        <>
                            {' '}
                            · {waiting} waiting on a reply
                        </>
                    )}
                </p>
            </div>

            <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
                {STATUS_ORDER.map((status) => {
                    const count = tickets.filter(
                        (ticket) => ticket.status === status
                    ).length
                    return (
                        <Link
                            key={status}
                            href={`/admin/tickets?status=${status}`}
                            className='rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-pink-300 hover:bg-pink-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-pink-500/40 dark:hover:bg-pink-500/10'
                        >
                            <p className='text-sm text-zinc-500'>
                                {STATUS_LABELS[status]}
                            </p>
                            <p
                                className={`${proximaNovaBold.className} mt-2 text-3xl tabular-nums`}
                            >
                                {isLoading ? '–' : count}
                            </p>
                        </Link>
                    )
                })}
            </div>

            <div className='grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]'>
                <section className='overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'>
                    <div className='flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800'>
                        <h2 className='text-sm font-medium'>Recent tickets</h2>
                        <Link
                            href='/admin/tickets'
                            className='text-sm text-pink-600 hover:text-pink-700 dark:text-pink-300'
                        >
                            Open inbox
                        </Link>
                    </div>
                    <TicketList
                        tickets={recent}
                        allTicketsForNumbering={tickets}
                        isLoading={isLoading}
                        error={error}
                        isUnread={needsReply}
                        showOpener
                        onSelect={(ticket) =>
                            router.push(`/admin/tickets?ticket=${ticket.id}`)
                        }
                        emptyMessage='No tickets yet.'
                    />
                </section>

                <section className='rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900'>
                    <h2 className='text-sm font-medium'>Announcements</h2>
                    <p className='mt-2 text-sm text-zinc-500'>
                        {announcementLive === null
                            ? 'Publish a live message to everyone, or to one player.'
                            : announcementLive
                              ? announcementTargeted
                                ? 'A message is live for one player.'
                                : 'A message is live on the site.'
                              : 'Nothing is live right now.'}
                    </p>
                    <Link
                        href='/admin/announcements'
                        className='mt-4 inline-flex cursor-pointer rounded-full bg-zinc-100 px-3 py-1.5 text-sm transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    >
                        Open announcements
                    </Link>
                </section>
            </div>
        </div>
    )
}
