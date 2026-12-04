'use client'

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import { getMyFeedbackTickets, type FeedbackTicket } from '@/lib/supabase'
import { useTicketLiveUpdates } from '@/hooks/useTicketLiveUpdates'
import {
    getStoredTickets,
    hasUnread,
    onFeedbackTicketsChanged,
    rememberTicket,
    type StoredTicket,
} from '@/utils/feedbackTickets'

interface FeedbackNoticeValue {
    unreadCount: number
    syncUnread: () => void
}

const FeedbackNoticeContext = createContext<FeedbackNoticeValue>({
    unreadCount: 0,
    syncUnread: () => {},
})

const FEEDBACK_REFRESH_COOLDOWN = 2 * 60 * 1000
let lastRefreshTime = 0

export function FeedbackNoticeProvider({ children }: { children: ReactNode }) {
    const [tickets, setTickets] = useState<FeedbackTicket[]>([])
    const [stored, setStored] = useState<StoredTicket[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const ticketsRef = useRef<FeedbackTicket[]>([])
    ticketsRef.current = tickets

    const applyTickets = useCallback((next: FeedbackTicket[]) => {
        ticketsRef.current = next
        setTickets(next)
        setUnreadCount(next.filter(hasUnread).length)
    }, [])

    const refresh = useCallback(async (force = false) => {
        if (!force && Date.now() - lastRefreshTime < FEEDBACK_REFRESH_COOLDOWN) {
            return
        }
        
        lastRefreshTime = Date.now()
        const known = getStoredTickets()
        setStored(known)
        
        if (known.length === 0) return
        
        try {
            const data = await getMyFeedbackTickets(
                known.map(({ id, token }) => ({ id, token }))
            )
            for (const ticket of data) {
                if (ticket.token) rememberTicket(ticket.id, ticket.token)
            }
            setStored(getStoredTickets())
            applyTickets(data)
        } catch (err) {
            console.error('feedback notices', err)
        }
    }, [applyTickets])

    useEffect(() => {
        void refresh()
    }, [refresh])

    useEffect(() => onFeedbackTicketsChanged(() => {
        void refresh(true)
    }), [refresh])

    useTicketLiveUpdates(stored, () => {
        void refresh(true)
    }, true)

    const syncUnread = useCallback(() => {
        setUnreadCount(ticketsRef.current.filter(hasUnread).length)
    }, [])

    return (
        <FeedbackNoticeContext.Provider value={{ unreadCount, syncUnread }}>
            {children}
        </FeedbackNoticeContext.Provider>
    )
}

export function useFeedbackNotice() {
    return useContext(FeedbackNoticeContext)
}
