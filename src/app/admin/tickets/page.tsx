import { Suspense } from 'react'
import TicketDesk from '@/components/admin/TicketDesk'

export default function AdminTicketsPage() {
    return (
        <Suspense
            fallback={
                <p className='flex flex-1 items-center justify-center text-sm text-zinc-500'>
                    Loading tickets...
                </p>
            }
        >
            <TicketDesk />
        </Suspense>
    )
}
