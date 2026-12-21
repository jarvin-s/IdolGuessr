import localFont from 'next/font/local'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

type MockPlayer = {
    name: string
    avatar?: string
    creator?: boolean
    mark?: 'correct' | 'wrong'
}

const ideas: {
    title: string
    caption: string
    action: string
    mine: MockPlayer[]
    theirs: MockPlayer[]
}[] = [
    {
        title: 'Choose the idol',
        caption: 'The creator picks who the round is about before anyone guesses.',
        action: 'Pick idol: KARINA',
        mine: [
            { name: 'Idol Guesser', creator: true },
            { name: 'Mina' },
        ],
        theirs: [{ name: 'Joon' }, { name: 'Hana', mark: 'wrong' }],
    },
    {
        title: 'See the answer',
        caption: 'The creator can peek at the hidden idol while the round is still live.',
        action: 'Answer: WINTER',
        mine: [
            { name: 'Idol Guesser', creator: true, mark: 'correct' },
            { name: 'Sora' },
        ],
        theirs: [{ name: 'Leo', mark: 'wrong' }, { name: 'Nari' }],
    },
    {
        title: 'Kick a player',
        caption: 'The creator removes someone from the match without leaving the round.',
        action: 'Kick Hana',
        mine: [
            { name: 'Idol Guesser', creator: true },
            { name: 'Mina', mark: 'correct' },
        ],
        theirs: [{ name: 'Hana', mark: 'wrong' }, { name: 'Joon' }],
    },
    {
        title: 'Change names',
        caption: 'The creator renames a player in the lobby or during the match.',
        action: 'Rename Joon to Ace',
        mine: [
            { name: 'Idol Guesser', creator: true },
            { name: 'Mina' },
        ],
        theirs: [{ name: 'Ace' }, { name: 'Hana' }],
    },
    {
        title: 'Skip the round',
        caption: 'The creator ends the current idol early and jumps to the next one.',
        action: 'Skip round',
        mine: [
            { name: 'Idol Guesser', creator: true },
            { name: 'Sora', mark: 'wrong' },
        ],
        theirs: [{ name: 'Leo' }, { name: 'Nari', mark: 'correct' }],
    },
]

export default function AdIdeaGallery() {
    return (
        <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
            <div>
                <h1 className={`${proximaNovaBold.className} text-2xl uppercase`}>Ad ideas</h1>
                <p className='mt-1 text-sm text-zinc-500'>
                    Mock multiplayer miniatures for ads. These creator powers are not live in matches.
                </p>
            </div>
            <div className='grid gap-5 md:grid-cols-2'>
                {ideas.map((idea) => (
                    <article
                        key={idea.title}
                        className='overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900'
                    >
                        <MiniMatch idea={idea} />
                        <div className='space-y-1 p-4'>
                            <h2 className='text-sm font-bold'>{idea.title}</h2>
                            <p className='text-sm text-zinc-500'>{idea.caption}</p>
                        </div>
                    </article>
                ))}
            </div>
        </div>
    )
}

function MiniMatch({
    idea,
}: {
    idea: (typeof ideas)[number]
}) {
    return (
        <div className='bg-zinc-950 p-3 text-white'>
            <div className='mb-2 flex items-center justify-between text-[10px] font-bold tracking-wide text-zinc-400 uppercase'>
                <span>Party</span>
                <span>Round 3</span>
            </div>
            <div className='mb-2 text-center'>
                <p className='text-[10px] font-bold text-zinc-400'>0:18</p>
                <p className='mt-1 inline-flex rounded-full bg-pink-600 px-2 py-0.5 text-[10px] font-bold'>x2</p>
            </div>
            <div className='grid grid-cols-2 items-start gap-3'>
                <TeamColumn players={idea.mine} hp='72%' align='left' />
                <TeamColumn players={idea.theirs} hp='54%' align='right' />
            </div>
            <div className='mt-3 rounded-lg bg-zinc-800 px-3 py-6 text-center text-xs font-bold tracking-wide text-zinc-300 uppercase'>
                Blurred idol
            </div>
            <div className='mt-2 rounded-full bg-amber-400 px-3 py-1.5 text-center text-[11px] font-bold text-zinc-950'>
                {idea.action}
            </div>
        </div>
    )
}

function TeamColumn({
    players,
    hp,
    align,
}: {
    players: MockPlayer[]
    hp: string
    align: 'left' | 'right'
}) {
    return (
        <div className='space-y-2'>
            <div className='h-2 overflow-hidden rounded-full bg-zinc-800'>
                <div
                    className={`h-full rounded-full ${align === 'left' ? 'bg-pink-500' : 'bg-sky-400'}`}
                    style={{ width: hp }}
                />
            </div>
            <div className={`flex flex-col gap-1.5 ${align === 'right' ? 'items-end' : ''}`}>
                {players.map((player) => (
                    <MiniPlayer key={player.name} player={player} align={align} />
                ))}
            </div>
        </div>
    )
}

function MiniPlayer({ player, align }: { player: MockPlayer; align: 'left' | 'right' }) {
    return (
        <div
            className={`flex max-w-full items-center gap-1 ${align === 'right' ? 'flex-row-reverse' : ''}`}
        >
            <span className='truncate text-[11px] font-medium'>{player.name}</span>
            {player.creator ? (
                <span className='rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950'>
                    HOST
                </span>
            ) : null}
            {player.mark === 'correct' ? (
                <span className='text-xs text-emerald-400' aria-label='Correct'>
                    ✓
                </span>
            ) : null}
            {player.mark === 'wrong' ? (
                <span className='text-xs font-bold text-red-500' aria-label='Incorrect'>
                    ✕
                </span>
            ) : null}
        </div>
    )
}
