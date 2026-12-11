import type { FeedbackTicket, TicketCategory, TicketStatus } from '@/lib/supabase'

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
    general: 'General',
    bug: 'Bug Report',
    feature: 'Feature Request',
    improvement: 'Improvement',
}

export const STATUS_LABELS: Record<TicketStatus, string> = {
    open: 'Open',
    in_progress: 'In progress',
    resolved: 'Resolved',
    closed: 'Closed',
}

const STATUS_STYLES: Record<TicketStatus, string> = {
    open: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200',
    in_progress: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
    resolved: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-200',
    closed: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
}

const STATUS_DOT: Record<TicketStatus, string> = {
    open: 'bg-sky-500',
    in_progress: 'bg-amber-500',
    resolved: 'bg-green-500',
    closed: 'bg-zinc-400',
}

export function StatusPill({ status }: { status: TicketStatus }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
        >
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} />
            {STATUS_LABELS[status]}
        </span>
    )
}

export function needsReply(ticket: FeedbackTicket): boolean {
    if (!ticket.last_user_message_at) return false
    if (ticket.status === 'closed') return false
    if (!ticket.last_admin_message_at) return true
    return (
        new Date(ticket.last_user_message_at).getTime() >
        new Date(ticket.last_admin_message_at).getTime()
    )
}

export function formatTicketDate(iso: string): string {
    const date = new Date(iso)
    return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

export function buildTicketNumberMap(tickets: FeedbackTicket[]): Map<string, number> {
    const sorted = [...tickets].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    )
    const map = new Map<string, number>()
    sorted.forEach((ticket, index) => {
        map.set(ticket.id, index + 1)
    })
    return map
}

export function resolveTicketNumber(
    ticket: FeedbackTicket,
    tickets?: FeedbackTicket[],
): number | null {
    if (ticket.ticket_number != null) return ticket.ticket_number
    if (!tickets?.length) return null
    return buildTicketNumberMap(tickets).get(ticket.id) ?? null
}

export function formatTicketNumber(number: number | null | undefined): string | null {
    if (number == null || number <= 0) return null
    return `#${number}`
}
