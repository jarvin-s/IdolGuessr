import type { FeedbackTicket } from '@/lib/supabase'
import { TicketOpenerLine } from './TicketOpener'
import {
    CATEGORY_LABELS,
    StatusPill,
    formatTicketDate,
    formatTicketNumber,
    resolveTicketNumber,
} from './ticketUi'

interface TicketListProps {
    tickets: FeedbackTicket[]
    isLoading: boolean
    error: string | null
    isUnread: (ticket: FeedbackTicket) => boolean
    onSelect: (ticket: FeedbackTicket) => void
    emptyMessage?: string
    selectedId?: string | null
    allTicketsForNumbering?: FeedbackTicket[]
    showOpener?: boolean
}

export default function TicketList({
    tickets,
    isLoading,
    error,
    isUnread,
    onSelect,
    emptyMessage = 'No tickets yet.',
    selectedId,
    allTicketsForNumbering,
    showOpener = false,
}: TicketListProps) {
    const numberingTickets = allTicketsForNumbering ?? tickets
    if (isLoading && tickets.length === 0) {
        return (
            <p className='px-3 py-8 text-center text-sm text-gray-500 dark:text-zinc-400'>
                Loading tickets...
            </p>
        )
    }
    if (error) {
        return <p className='px-3 py-8 text-center text-sm text-red-600'>{error}</p>
    }
    if (tickets.length === 0) {
        return (
            <p className='px-3 py-8 text-center text-sm text-gray-500 dark:text-zinc-400'>
                {emptyMessage}
            </p>
        )
    }

    return (
        <ul className='divide-y divide-zinc-200 dark:divide-zinc-800'>
            {tickets.map((ticket) => {
                const unread = isUnread(ticket)
                const selected = ticket.id === selectedId
                const ticketNumberLabel = formatTicketNumber(
                    resolveTicketNumber(ticket, numberingTickets)
                )
                return (
                    <li key={ticket.id}>
                        <button
                            type='button'
                            onClick={() => onSelect(ticket)}
                            className={`flex w-full cursor-pointer items-start gap-3 px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-500 ${
                                selected
                                    ? 'bg-pink-50 dark:bg-pink-500/10'
                                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/80'
                            }`}
                        >
                            <span
                                className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${unread ? 'bg-pink-500' : 'bg-transparent'}`}
                                aria-label={unread ? 'Needs a reply' : undefined}
                            />
                            <span className='min-w-0 flex-1'>
                                <span className='flex items-baseline justify-between gap-3'>
                                    <span
                                        className={`truncate text-sm ${
                                            unread
                                                ? 'font-semibold text-black dark:text-zinc-100'
                                                : 'text-gray-800 dark:text-zinc-200'
                                        }`}
                                    >
                                        {ticketNumberLabel && (
                                            <span className='mr-2 font-mono text-xs text-gray-500 dark:text-zinc-400'>
                                                {ticketNumberLabel}
                                            </span>
                                        )}
                                        {ticket.subject}
                                    </span>
                                    <time
                                        dateTime={ticket.updated_at}
                                        className='shrink-0 text-[11px] text-gray-400 dark:text-zinc-500'
                                    >
                                        {formatTicketDate(ticket.updated_at)}
                                    </time>
                                </span>
                                <span className='mt-1.5 flex min-w-0 items-center gap-2 text-xs text-gray-500 dark:text-zinc-400'>
                                    <StatusPill status={ticket.status} />
                                    <span className='truncate'>
                                        {CATEGORY_LABELS[ticket.category] ??
                                            ticket.category}
                                    </span>
                                </span>
                                {showOpener && (
                                    <span className='mt-1 block truncate text-xs text-gray-500 dark:text-zinc-400'>
                                        <TicketOpenerLine opener={ticket.opener} />
                                    </span>
                                )}
                            </span>
                        </button>
                    </li>
                )
            })}
        </ul>
    )
}
