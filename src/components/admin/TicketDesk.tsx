'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import localFont from 'next/font/local'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
    adminGetThread,
    adminListTickets,
    adminReply,
    adminSetStatus,
    supabase,
    type FeedbackThread,
    type FeedbackTicket,
    type TicketCategory,
    type TicketStatus,
} from '@/lib/supabase'
import TicketList from '@/components/feedback/TicketList'
import TicketThread from '@/components/feedback/TicketThread'
import { TicketOpenerCard } from '@/components/feedback/TicketOpener'
import {
    CATEGORY_LABELS,
    STATUS_LABELS,
    StatusPill,
    formatTicketDate,
    formatTicketNumber,
    needsReply,
    resolveTicketNumber,
} from '@/components/feedback/ticketUi'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

const STATUS_ORDER: TicketStatus[] = [
    'open',
    'in_progress',
    'resolved',
    'closed',
]

function readStatus(value: string | null): TicketStatus | 'all' {
    if (value && STATUS_ORDER.includes(value as TicketStatus)) {
        return value as TicketStatus
    }
    return 'all'
}

function readCategory(value: string | null): TicketCategory | 'all' {
    if (value && value in CATEGORY_LABELS) return value as TicketCategory
    return 'all'
}

export default function TicketDesk() {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const reducedMotion = useReducedMotion()
    const statusFilter = readStatus(searchParams.get('status'))
    const categoryFilter = readCategory(searchParams.get('category'))
    const selectedId = searchParams.get('ticket')

    const [tickets, setTickets] = useState<FeedbackTicket[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [thread, setThread] = useState<FeedbackThread | null>(null)
    const [threadError, setThreadError] = useState<string | null>(null)
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

    const loadTickets = useCallback(async () => {
        setIsLoading(true)
        setError(null)
        try {
            setTickets(await adminListTickets('all'))
        } catch (err) {
            console.error('Error loading tickets:', err)
            setError('Could not load tickets.')
        } finally {
            setIsLoading(false)
        }
    }, [])

    const selectedIdRef = useRef<string | null>(null)
    selectedIdRef.current = selectedId
    const loadTicketsRef = useRef(loadTickets)
    loadTicketsRef.current = loadTickets

    const loadThread = useCallback(async (ticketId: string) => {
        setThreadError(null)
        try {
            const data = await adminGetThread(ticketId)
            if (selectedIdRef.current === ticketId) setThread(data)
        } catch (err) {
            console.error('Error loading thread:', err)
            if (selectedIdRef.current === ticketId) {
                setThreadError('Could not load this ticket.')
            }
        }
    }, [])

    useEffect(() => {
        void loadTickets()
    }, [loadTickets])

    useEffect(() => {
        if (!selectedId) {
            setThread(null)
            setThreadError(null)
            return
        }
        setThread(null)
        void loadThread(selectedId)
    }, [selectedId, loadThread])

    useEffect(() => {
        const channel = supabase
            .channel('admin-feedback-tickets')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'feedback_tickets' },
                (payload) => {
                    loadTicketsRef.current()
                    const changedId =
                        (payload.new as Partial<FeedbackTicket> | null)?.id ??
                        (payload.old as Partial<FeedbackTicket> | null)?.id
                    if (changedId && changedId === selectedIdRef.current) {
                        void loadThread(changedId)
                    }
                }
            )
            .subscribe()
        return () => {
            void supabase.removeChannel(channel)
        }
    }, [loadThread])

    const updateQuery = useCallback(
        (changes: {
            status?: TicketStatus | 'all'
            category?: TicketCategory | 'all'
            ticket?: string | null
        }) => {
            const params = new URLSearchParams(searchParams.toString())
            if (changes.status !== undefined) {
                if (changes.status === 'all') params.delete('status')
                else params.set('status', changes.status)
            }
            if (changes.category !== undefined) {
                if (changes.category === 'all') params.delete('category')
                else params.set('category', changes.category)
            }
            if (changes.ticket !== undefined) {
                if (!changes.ticket) params.delete('ticket')
                else params.set('ticket', changes.ticket)
            }
            const query = params.toString()
            router.replace(query ? `${pathname}?${query}` : pathname, {
                scroll: false,
            })
        },
        [pathname, router, searchParams]
    )

    const categoryTickets = useMemo(
        () =>
            categoryFilter === 'all'
                ? tickets
                : tickets.filter((ticket) => ticket.category === categoryFilter),
        [tickets, categoryFilter]
    )

    const visibleTickets = useMemo(
        () =>
            statusFilter === 'all'
                ? categoryTickets
                : categoryTickets.filter((ticket) => ticket.status === statusFilter),
        [categoryTickets, statusFilter]
    )

    const counts: Record<TicketStatus | 'all', number> = {
        all: categoryTickets.length,
        open: categoryTickets.filter((ticket) => ticket.status === 'open').length,
        in_progress: categoryTickets.filter(
            (ticket) => ticket.status === 'in_progress'
        ).length,
        resolved: categoryTickets.filter((ticket) => ticket.status === 'resolved')
            .length,
        closed: categoryTickets.filter((ticket) => ticket.status === 'closed')
            .length,
    }

    const awaitingReply = visibleTickets.filter(needsReply).length
    const summary = tickets.find((ticket) => ticket.id === selectedId) ?? null
    const activeThread =
        thread && thread.ticket.id === selectedId ? thread : null
    const activeTicket = activeThread?.ticket ?? summary
    const activeTicketNumber = activeTicket
        ? resolveTicketNumber(activeTicket, tickets)
        : null
    const activeTicketNumberLabel = formatTicketNumber(activeTicketNumber)
    const showThread = selectedId !== null

    const handleReply = async (body: string) => {
        if (!activeThread) return
        await adminReply(activeThread.ticket.id, body)
        await Promise.all([loadThread(activeThread.ticket.id), loadTickets()])
    }

    const handleStatus = async (status: TicketStatus) => {
        if (!activeThread) return
        setIsUpdatingStatus(true)
        try {
            await adminSetStatus(activeThread.ticket.id, status)
            await Promise.all([
                loadThread(activeThread.ticket.id),
                loadTickets(),
            ])
        } catch (err) {
            console.error('Error updating status:', err)
            setThreadError('Could not update status.')
        } finally {
            setIsUpdatingStatus(false)
        }
    }

    return (
        <div className='flex min-h-0 flex-1 bg-white dark:bg-zinc-900'>
            <section
                className={`${showThread ? 'hidden md:flex' : 'flex'} min-h-0 w-full shrink-0 flex-col border-zinc-200 md:w-80 md:border-r dark:border-zinc-800`}
            >
                <div className='border-b border-zinc-200 px-4 py-4 dark:border-zinc-800'>
                    <div className='flex items-center justify-between gap-3'>
                        <h1 className={`${proximaNovaBold.className} uppercase`}>
                            Tickets
                        </h1>
                        <button
                            type='button'
                            onClick={() => void loadTickets()}
                            disabled={isLoading}
                            className='cursor-pointer rounded-full bg-zinc-100 px-3 py-1 text-xs transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            {isLoading ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                    <p className='mt-1 text-xs text-zinc-500'>
                        {awaitingReply} waiting on a reply
                    </p>
                </div>

                <div className='space-y-3 border-b border-zinc-200 p-3 dark:border-zinc-800'>
                    <div className='flex flex-col gap-0.5' role='group' aria-label='Status'>
                        <QueueFilter
                            label='All'
                            count={counts.all}
                            active={statusFilter === 'all'}
                            onClick={() => updateQuery({ status: 'all' })}
                        />
                        {STATUS_ORDER.map((status) => (
                            <QueueFilter
                                key={status}
                                label={STATUS_LABELS[status]}
                                count={counts[status]}
                                active={statusFilter === status}
                                onClick={() => updateQuery({ status })}
                            />
                        ))}
                    </div>
                    <label className='block'>
                        <span className='sr-only'>Category</span>
                        <select
                            value={categoryFilter}
                            onChange={(event) =>
                                updateQuery({
                                    category: event.target.value as
                                        | TicketCategory
                                        | 'all',
                                })
                            }
                            className='w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950'
                        >
                            <option value='all'>All categories</option>
                            {(
                                Object.keys(CATEGORY_LABELS) as TicketCategory[]
                            ).map((key) => (
                                <option key={key} value={key}>
                                    {CATEGORY_LABELS[key]}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className='min-h-0 flex-1 overflow-y-auto'>
                    <TicketList
                        tickets={visibleTickets}
                        allTicketsForNumbering={tickets}
                        isLoading={isLoading}
                        error={error}
                        isUnread={needsReply}
                        onSelect={(ticket) =>
                            updateQuery({ ticket: ticket.id })
                        }
                        selectedId={selectedId}
                        showOpener
                        emptyMessage='No tickets match these filters.'
                    />
                </div>
            </section>

            <section
                className={`${showThread ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-1 flex-col`}
            >
                {!selectedId ? (
                    <p className='m-auto px-6 text-center text-sm text-zinc-500'>
                        Select a ticket to view the conversation.
                    </p>
                ) : (
                    <AnimatePresence mode='wait' initial={false}>
                        <motion.div
                            key={selectedId}
                            className='flex min-h-0 flex-1 flex-col'
                            initial={
                                reducedMotion ? false : { opacity: 0, y: 6 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                                reducedMotion
                                    ? { opacity: 1 }
                                    : { opacity: 0, y: -6 }
                            }
                            transition={{
                                duration: reducedMotion ? 0 : 0.16,
                            }}
                        >
                            <header className='border-b border-zinc-200 px-4 py-4 dark:border-zinc-800'>
                                <button
                                    type='button'
                                    onClick={() => updateQuery({ ticket: null })}
                                    className='mb-3 cursor-pointer text-sm text-zinc-500 hover:text-zinc-800 md:hidden dark:hover:text-zinc-200'
                                >
                                    ← Back to tickets
                                </button>
                                <div className='flex flex-wrap items-start justify-between gap-3'>
                                    <h2
                                        className={`${proximaNovaBold.className} min-w-0 flex-1 text-lg break-words`}
                                    >
                                        {activeTicketNumberLabel && (
                                            <span className='mr-2 font-mono text-sm font-normal text-zinc-500'>
                                                {activeTicketNumberLabel}
                                            </span>
                                        )}
                                        {activeTicket?.subject ?? 'Ticket'}
                                    </h2>
                                </div>
                                {activeThread && (
                                    <div className='mt-3 flex flex-wrap items-center gap-2 lg:hidden'>
                                        <StatusPill
                                            status={activeThread.ticket.status}
                                        />
                                        <StatusButtons
                                            current={activeThread.ticket.status}
                                            disabled={isUpdatingStatus}
                                            onChange={handleStatus}
                                        />
                                    </div>
                                )}
                            </header>

                            {threadError && !activeThread ? (
                                <p className='m-auto text-sm text-red-600'>
                                    {threadError}
                                </p>
                            ) : !activeThread ? (
                                <p className='m-auto text-sm text-zinc-500'>
                                    Loading ticket...
                                </p>
                            ) : (
                                <div className='flex min-h-0 flex-1'>
                                    <div className='flex min-h-0 min-w-0 flex-1 flex-col px-4 py-4'>
                                        <div className='mb-3 lg:hidden'>
                                            <TicketOpenerCard
                                                opener={activeThread.ticket.opener}
                                            />
                                        </div>
                                        {threadError && (
                                            <p className='mb-2 text-sm text-red-600'>
                                                {threadError}
                                            </p>
                                        )}
                                        <TicketThread
                                            thread={activeThread}
                                            viewer='admin'
                                            onSend={handleReply}
                                            canReply
                                            ticketNumber={activeTicketNumber}
                                            showMeta={false}
                                        />
                                    </div>
                                    <aside className='hidden w-72 shrink-0 flex-col gap-5 overflow-y-auto border-l border-zinc-200 px-4 py-4 lg:flex dark:border-zinc-800'>
                                        <Property label='Status'>
                                            <div className='flex flex-col items-start gap-2'>
                                                <StatusPill
                                                    status={
                                                        activeThread.ticket
                                                            .status
                                                    }
                                                />
                                                <StatusButtons
                                                    current={
                                                        activeThread.ticket
                                                            .status
                                                    }
                                                    disabled={isUpdatingStatus}
                                                    onChange={handleStatus}
                                                />
                                            </div>
                                        </Property>
                                        <Property label='Category'>
                                            <p className='text-sm'>
                                                {CATEGORY_LABELS[
                                                    activeThread.ticket.category
                                                ] ?? activeThread.ticket.category}
                                            </p>
                                        </Property>
                                        <Property label='Opened'>
                                            <p className='text-sm'>
                                                {formatTicketDate(
                                                    activeThread.ticket.created_at
                                                )}
                                            </p>
                                        </Property>
                                        <Property label='Updated'>
                                            <p className='text-sm'>
                                                {formatTicketDate(
                                                    activeThread.ticket.updated_at
                                                )}
                                            </p>
                                        </Property>
                                        <Property label='Requester'>
                                            <TicketOpenerCard
                                                opener={activeThread.ticket.opener}
                                            />
                                        </Property>
                                    </aside>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                )}
            </section>
        </div>
    )
}

function QueueFilter({
    label,
    count,
    active,
    onClick,
}: {
    label: string
    count: number
    active: boolean
    onClick: () => void
}) {
    return (
        <button
            type='button'
            onClick={onClick}
            aria-pressed={active}
            className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
        >
            <span>{label}</span>
            <span className='font-mono text-xs tabular-nums'>{count}</span>
        </button>
    )
}

function Property({
    label,
    children,
}: {
    label: string
    children: React.ReactNode
}) {
    return (
        <div>
            <p className='mb-1.5 text-[11px] tracking-wide text-zinc-400 uppercase'>
                {label}
            </p>
            {children}
        </div>
    )
}

function StatusButtons({
    current,
    disabled,
    onChange,
}: {
    current: TicketStatus
    disabled: boolean
    onChange: (status: TicketStatus) => void
}) {
    const actions: { status: TicketStatus; label: string }[] =
        current === 'resolved' || current === 'closed'
            ? [{ status: 'open', label: 'Reopen' }]
            : [
                  ...(current === 'open'
                      ? [
                            {
                                status: 'in_progress' as const,
                                label: 'In progress',
                            },
                        ]
                      : []),
                  { status: 'resolved', label: 'Resolve' },
              ]
    if (current !== 'closed') actions.push({ status: 'closed', label: 'Close' })

    return (
        <div className='flex flex-wrap gap-2'>
            {actions.map(({ status, label }) => (
                <button
                    key={status}
                    type='button'
                    onClick={() => onChange(status)}
                    disabled={disabled}
                    className={`cursor-pointer rounded-full px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        status === 'resolved'
                            ? 'bg-green-500 text-white hover:bg-green-600'
                            : status === 'closed'
                              ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                              : 'bg-pink-500 text-white hover:bg-pink-600'
                    }`}
                >
                    {label}
                </button>
            ))}
        </div>
    )
}
