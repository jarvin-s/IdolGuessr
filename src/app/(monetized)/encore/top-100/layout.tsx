import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Top 100 popular K-pop songs',
    description:
        'See the current Top 100 most popular K-pop songs used in IdolGuessr Party Encore.',
}

export default function EncoreTop100Layout({
    children,
}: {
    children: React.ReactNode
}) {
    return children
}
