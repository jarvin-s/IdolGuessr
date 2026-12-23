import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: { absolute: 'Party - IdolGuessr' },
}

export default function PartyLayout({ children }: { children: React.ReactNode }) {
    return children
}
