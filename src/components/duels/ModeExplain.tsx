export interface ModeExplainItem {
    question: string
    answer: string
}

export const DUELS_EXPLAIN: ModeExplainItem[] = [
    {
        question: 'What is Duels?',
        answer: 'Duels is a head-to-head match. You and your opponent guess the same idol at the same time, and the better guess deals damage. There are no hints or skips. The duel ends when one side runs out of health.',
    },
    {
        question: 'What is the difference between Quick match and Ranked?',
        answer: 'Quick match lets you choose groups, generations, and image style, then finds an opponent. Ranked uses a set ruleset and updates your rating on your profile and the Ranked leaderboard. Ranked needs a logged-in account with a nickname. Quick match can be played as a guest.',
    },
]

export const PARTY_EXPLAIN: ModeExplainItem[] = [
    {
        question: 'What is Party?',
        answer: 'Party is a private lobby. Host a game or join with a 6 character code. The host picks Visual, Classic, or Encore, the filters, the round timer, the timer after a correct guess, and how many people can join. Each team needs at least one player before the host can start. Share the party link or code with your friends.',
    },
]

export default function ModeExplain({ items }: { items: ModeExplainItem[] }) {
    return (
        <div className='w-full space-y-2 text-left'>
            {items.map((item) => (
                <details
                    key={item.question}
                    className='group rounded-lg border border-gray-200 transition-colors open:bg-gray-50 dark:border-zinc-700 dark:open:bg-zinc-800'
                >
                    <summary className='flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-bold [&::-webkit-details-marker]:hidden'>
                        {item.question}
                        <svg
                            className='h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180 dark:text-zinc-500'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                            aria-hidden
                        >
                            <path
                                strokeLinecap='round'
                                strokeLinejoin='round'
                                strokeWidth={2}
                                d='M19 9l-7 7-7-7'
                            />
                        </svg>
                    </summary>
                    <p className='px-4 pb-4 text-gray-600 dark:text-zinc-400'>{item.answer}</p>
                </details>
            ))}
        </div>
    )
}
