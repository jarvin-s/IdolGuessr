import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import localFont from 'next/font/local'
import GmtPlus2Clock from '@/components/faq/GmtPlus2Clock'
import SiteFooter from '@/components/layout/SiteFooter'
import {
    DIFFICULTIES,
    DIFFICULTY_DESCRIPTIONS,
    DIFFICULTY_LABELS,
} from '@/utils/difficulty'

const proximaNovaBold = localFont({
    src: '../../../../public/fonts/proximanova_bold.otf',
})

export const metadata: Metadata = {
    title: 'FAQ',
    description:
        'Frequently asked questions about IdolGuessr and its Classic, Visual, Unshuffled, Encore, Hangul, Challenge, and Multiplayer game modes.',
}

interface FaqItem {
    question: string
    answer: ReactNode
    plainAnswer: string
}

interface FaqSection {
    title: string
    items: FaqItem[]
}

const difficultySummary = DIFFICULTIES.map(
    (d) => `${DIFFICULTY_LABELS[d]}: ${DIFFICULTY_DESCRIPTIONS[d]}`
).join('. ')

const sections: FaqSection[] = [
    {
        title: 'The game',
        items: [
            {
                question: 'What is IdolGuessr?',
                plainAnswer:
                    'IdolGuessr is a K-pop guessing game. You can play Classic, Visual, Unshuffled, Encore, Hangul, Challenge, and Multiplayer.',
                answer: (
                    <p>
                        IdolGuessr is a K-pop guessing game. You can play{' '}
                        <strong>Classic</strong>, <strong>Visual</strong>,{' '}
                        <strong>Unshuffled</strong>, <strong>Encore</strong>,{' '}
                        <strong>Hangul</strong>, <strong>Challenge</strong>, and{' '}
                        <strong>Multiplayer</strong>.
                    </p>
                ),
            },
            {
                question: 'How do I play?',
                plainAnswer:
                    'Open the home screen and pick a mode. Classic uses attribute clues, Visual uses a photo, Unshuffled and Encore use songs, and Hangul uses a Korean name. Each mode has its own how to play guide in the menu.',
                answer: (
                    <p>
                        Open the home screen and pick a mode. Classic uses
                        attribute clues, Visual uses a photo, Unshuffled and
                        Encore use songs, and Hangul uses a Korean name. Each
                        mode has its own <strong>How to play</strong> guide in
                        the menu.
                    </p>
                ),
            },
            {
                question: 'When does the daily puzzle change?',
                plainAnswer:
                    'Classic, Visual, Unshuffled, and Encore each get a new daily puzzle at 12:00 AM GMT+2 (Europe/Amsterdam). The countdown on the Daily page shows how long until the next one.',
                answer: (
                    <p>
                        Classic, Visual, Unshuffled, and Encore each get a new
                        daily puzzle at 00:00 GMT+2 (Europe/Amsterdam). The
                        countdown on the Daily page shows how long until the
                        next one.
                        <br />
                        Current time in GMT+2: <GmtPlus2Clock />
                    </p>
                ),
            },
            {
                question: 'Can I play puzzles from previous days?',
                plainAnswer:
                    'Yes. In Visual Daily or Classic Daily, open the menu and choose Past idols. In Unshuffled Daily or Encore Daily, choose Past songs. After you finish an old Classic daily, Play another idol opens the calendar again.',
                answer: (
                    <p>
                        Yes. In Visual Daily or Classic Daily, open the menu
                        and choose <strong>Past idols</strong>. In Unshuffled
                        Daily or Encore Daily, choose{' '}
                        <strong>Past songs</strong>. After you finish an old
                        Classic daily, <strong>Play another idol</strong> opens
                        the calendar again.
                    </p>
                ),
            },
            {
                question: 'Why does it say my guess is not in the list?',
                plainAnswer:
                    'Guesses must be a known idol stage name. If an idol is missing, let us know through Feedback in the menu.',
                answer: (
                    <p>
                        Guesses must be a known idol stage name. If an idol is
                        missing, let us know through <strong>Feedback</strong>{' '}
                        in the menu.
                    </p>
                ),
            },
            {
                question: 'Can I suggest a group to be added to the game?',
                plainAnswer:
                    "Of course! Open Feedback in the menu and suggest as many groups as you want. Keep in mind I'm currently the only person working on the game so it might take some time.",
                answer: (
                    <p>
                        Of course! Open <strong>Feedback</strong> in the menu
                        and suggest as many groups as you want. Keep in mind
                        I&apos;m currently the only person working on the game
                        so it might take some time.
                    </p>
                ),
            },
        ],
    },
    {
        title: 'Game modes',
        items: [
            {
                question: 'What is Classic mode?',
                plainAnswer:
                    'Classic mode is an attribute guessing mode. Each guess reveals tiles like group, gender, generation, agency, nationality, positions, birth year, and height to help you narrow down the correct idol.',
                answer: (
                    <p>
                        Classic mode is an attribute guessing mode. Each guess
                        reveals tiles like <strong>group</strong>,{' '}
                        <strong>gender</strong>, <strong>generation</strong>,{' '}
                        <strong>agency</strong>, <strong>nationality</strong>,{' '}
                        <strong>positions</strong>, <strong>birth year</strong>,
                        {' '}and <strong>height</strong> to help you narrow down
                        the correct idol.
                    </p>
                ),
            },
            {
                question: 'How does Classic mode work?',
                plainAnswer:
                    'Search for an idol and submit a guess. After each guess, the attribute tiles show what matches, what is partially correct, and whether values like generation, birth year, or height should be higher or lower.',
                answer: (
                    <p>
                        Search for an idol and submit a guess. After each
                        guess, the attribute tiles show what matches, what is
                        partially correct, and whether values like generation,
                        birth year, or height should be higher or lower.
                    </p>
                ),
            },
            {
                question: 'What do the colors and arrows mean in Classic mode?',
                plainAnswer:
                    'A full match means that attribute is correct. A partial match means part of it overlaps, like a shared position, nationality, or parent agency. Arrows point you toward the correct direction for generation, birth year, and height.',
                answer: (
                    <p>
                        A full match means that attribute is correct. A partial
                        match means part of it overlaps, like a shared
                        position, nationality, or parent agency. Arrows point
                        you toward the correct direction for generation, birth
                        year, and height.
                    </p>
                ),
            },
            {
                question: 'What is the difference between Classic daily and Classic infinite?',
                plainAnswer:
                    'Classic daily gives everyone the same idol for the day. Classic infinite lets you keep playing new rounds and build a streak. You can filter by group and generation, and optionally set a guess limit of 4, 6, 8, or 10.',
                answer: (
                    <p>
                        Classic daily gives everyone the same idol for the day.
                        Classic infinite lets you keep playing new rounds and
                        build a streak. You can filter by group and generation,
                        and optionally set a guess limit of 4, 6, 8, or 10.
                    </p>
                ),
            },
            {
                question: 'Can I give up in Classic mode?',
                plainAnswer:
                    'Yes. In Classic daily, Give up appears after your third guess. In Classic infinite, Reveal is available above the grid. Both reveal the answer and end your streak.',
                answer: (
                    <p>
                        Yes. In Classic daily, <strong>Give up</strong> appears
                        after your third guess. In Classic infinite,{' '}
                        <strong>Reveal</strong> is available above the grid.
                        Both reveal the answer and end your streak.
                    </p>
                ),
            },
            {
                question: 'What is Visual mode?',
                plainAnswer:
                    'Visual mode shows a pixelated or zoomed photo of an idol. Type their stage name to guess. Daily gives everyone the same idol and 6 tries. Infinite gives you one idol after another so you can build a streak.',
                answer: (
                    <p>
                        Visual mode shows a pixelated or zoomed photo of an
                        idol. Type their stage name to guess.{' '}
                        <Link href='/visual' className='underline'>
                            Daily
                        </Link>{' '}
                        gives everyone the same idol and 6 tries.{' '}
                        <Link href='/visual/infinite' className='underline'>
                            Infinite
                        </Link>{' '}
                        gives you one idol after another so you can build a
                        streak.
                    </p>
                ),
            },
            {
                question: 'What is Visual Infinite?',
                plainAnswer:
                    'Visual Infinite gives you one idol after another so you can build a streak. You can filter by boy groups, girl groups and generation, choose Pixelated or Zoomed, and pick Easy, Normal, Hard, or Challenger. Each difficulty and image style keeps its own streak. Opening Infinite lets you continue or end a saved run. Ending a run resets that streak.',
                answer: (
                    <p>
                        Visual Infinite gives you one idol after another so you
                        can build a streak. You can filter by boy groups, girl
                        groups and generation, choose Pixelated or Zoomed, and
                        pick Easy, Normal, Hard, or Challenger. Each difficulty
                        and image style keeps its own streak. Opening Infinite
                        lets you continue or end a saved run. Ending a run
                        resets that streak.
                    </p>
                ),
            },
            {
                question: 'What are the Visual Infinite difficulty levels?',
                plainAnswer: `${difficultySummary}. In Challenger you only see the first 3 photos, and the clear photo is shown after the round.`,
                answer: (
                    <>
                        <ul className='space-y-1'>
                            {DIFFICULTIES.map((d) => (
                                <li key={d}>
                                    <strong>{DIFFICULTY_LABELS[d]}:</strong>{' '}
                                    {DIFFICULTY_DESCRIPTIONS[d]}
                                </li>
                            ))}
                        </ul>
                        <p className='mt-2'>
                            In Challenger you only see the first 3 photos, and
                            the clear photo is shown after the round.
                        </p>
                    </>
                ),
            },
            {
                question: 'What do hints and skips do?',
                plainAnswer:
                    "In Visual Infinite, a hint shows the idol's group name. A skip moves you to the next idol without breaking your streak.",
                answer: (
                    <p>
                        In Visual Infinite, a hint shows the idol&apos;s group
                        name. A skip moves you to the next idol without breaking
                        your streak.
                    </p>
                ),
            },
            {
                question: 'What is Unshuffled mode?',
                plainAnswer:
                    "Unshuffled scrambles a K-pop song into pieces. Tap a piece to hear it, then drag it into the puzzle. The two corner pieces are already in place. Check shows which pieces are right and adds 10 seconds. Play the Daily once per day, or Infinite with group filters.",
                answer: (
                    <p>
                        Unshuffled scrambles a K-pop song into pieces. Tap a
                        piece to hear it, then drag it into the puzzle. The two
                        corner pieces are already in place. Check shows which
                        pieces are right and adds 10 seconds. Play the{' '}
                        <Link href='/unshuffled' className='underline'>
                            Daily
                        </Link>{' '}
                        once per day, or{' '}
                        <Link href='/unshuffled/infinite' className='underline'>
                            Infinite
                        </Link>{' '}
                        with group filters.
                    </p>
                ),
            },
            {
                question: 'What is Encore mode?',
                plainAnswer:
                    'Encore plays a snippet of a K-pop song across five stages: 0.1s, 0.5s, 2s, 8s, and 15s. Pick the song from the search list or skip to unlock the next longer clip. Fewer clips means a better score. Play the Daily Encore once per day or Infinite mode with group, generation, and boy or girl group filters.',
                answer: (
                    <p>
                        Encore plays a snippet of a K-pop song across five
                        stages: <strong>0.1s, 0.5s, 2s, 8s, and 15s</strong>.
                        Pick the song from the search list or skip to unlock the
                        next longer clip. Fewer clips means a better score. Play
                        the{' '}
                        <Link href='/encore' className='underline'>
                            Daily Encore
                        </Link>{' '}
                        once per day or{' '}
                        <Link href='/encore/infinite' className='underline'>
                            Infinite mode
                        </Link>{' '}
                        with group, generation, and boy or girl group filters.
                    </p>
                ),
            },
            {
                question: 'What is Hangul mode?',
                plainAnswer:
                    "You see an idol's name written in Korean (Hangul) and type their English name. You get 3 guesses and 3 skips. A hint reveals their group, and a skip moves you to the next idol without breaking your streak. You can filter by boy groups, girl groups, or both.",
                answer: (
                    <p>
                        You see an idol&apos;s name written in Korean (Hangul)
                        and type their English name. You get 3 guesses and 3
                        skips. A hint reveals their group, and a skip moves you
                        to the next idol without breaking your streak. You can
                        filter by
                        boy groups, girl groups, or both.{' '}
                        <Link href='/hangul' className='underline'>
                            Play Hangul
                        </Link>
                        .
                    </p>
                ),
            },
            {
                question: 'How do Challenge links work?',
                plainAnswer:
                    'Challenge uses Visual photos. Create a challenge with 5, 10, 15 or 20 idols, choose groups and generations, share the link with friends, and compare your results.',
                answer: (
                    <p>
                        Challenge uses Visual photos.{' '}
                        <Link href='/challenge' className='underline'>
                            Create a challenge
                        </Link>{' '}
                        with 5, 10, 15 or 20 idols, choose groups and
                        generations, share the link with friends, and compare
                        your results.
                    </p>
                ),
            },
        ],
    },
    {
        title: 'Multiplayer',
        items: [
            {
                question: 'What is Multiplayer?',
                plainAnswer:
                    'Multiplayer is how you play with other people. Open the menu and choose Multiplayer. Duels matches you with an opponent. Party is a private lobby for friends.',
                answer: (
                    <p>
                        Multiplayer is how you play with other people. Open the
                        menu and choose <strong>Multiplayer</strong>.{' '}
                        <strong>Duels</strong> matches you with an opponent.{' '}
                        <strong>Party</strong> is a private lobby for friends.
                    </p>
                ),
            },
            {
                question: 'What is Duels?',
                plainAnswer:
                    'Duels is a head-to-head match. You and your opponent guess the same idol at the same time, and the better guess deals damage. There are no hints or skips. The duel ends when one side runs out of health. Open Duels and press Play to start a Quick match or a Ranked match.',
                answer: (
                    <p>
                        Duels is a head-to-head match. You and your opponent
                        guess the same idol at the same time, and the better
                        guess deals damage. There are no hints or skips. The
                        duel ends when one side runs out of health. Open{' '}
                        <Link href='/duels' className='underline'>
                            Duels
                        </Link>{' '}
                        and press <strong>Play</strong> to start a Quick match
                        or a Ranked match.
                    </p>
                ),
            },
            {
                question: 'What is the difference between Quick match and Ranked?',
                plainAnswer:
                    'Quick match is Visual. You can choose groups, generations, and image style, then find an opponent. Classic and Encore are available in Party. Ranked uses a set ruleset and updates your rating on your profile and the Ranked leaderboard. Ranked needs a logged-in account with a nickname. Quick match can be played as a guest.',
                answer: (
                    <p>
                        Quick match is Visual. You can choose groups,
                        generations, and image style, then find an opponent.
                        Classic and Encore are available in Party. Ranked uses a
                        set ruleset and updates your rating on your profile and
                        the Ranked leaderboard. Ranked needs a logged-in account
                        with a nickname. Quick match can be played as a guest.
                    </p>
                ),
            },
            {
                question: 'What is Party?',
                plainAnswer:
                    'Party is a private lobby. Host a game or join with a 6 character code. The host picks Visual, Classic, or Encore, the filters, the round timer, the timer after a correct guess, and how many people can join. Each team needs at least one player before the host can start. Share the party link or code with your friends.',
                answer: (
                    <p>
                        Party is a private lobby.{' '}
                        <Link href='/party' className='underline'>
                            Host a game
                        </Link>{' '}
                        or join with a 6 character code. The host picks Visual,
                        Classic, or Encore, the filters, the round timer, the
                        timer after a correct guess, and how many
                        people can join. Each team needs at least one player
                        before the host can start. Share the party link or code
                        with your friends.
                    </p>
                ),
            },
        ],
    },
    {
        title: 'Statistics',
        items: [
            {
                question: 'Where are my statistics saved?',
                plainAnswer:
                    'On your account. Your profile shows stats for Visual, Classic, Encore, Hangul, Duels, and Party, plus your Ranked rating. Guest progress stays in this browser. Sign in to keep it when you switch devices. Older streaks saved in this browser are imported onto your profile and stay off the leaderboard.',
                answer: (
                    <p>
                        On your account. Your{' '}
                        <Link href='/profile' className='underline'>
                            profile
                        </Link>{' '}
                        shows stats for Visual, Classic, Encore, Hangul, Duels,
                        and Party, plus your Ranked rating. Guest progress stays
                        in this browser. Sign in to keep it when you switch
                        devices. Older streaks saved in this browser are
                        imported onto your profile and stay off the leaderboard.
                    </p>
                ),
            },
            {
                question: 'Does each difficulty have its own stats?',
                plainAnswer:
                    'Yes. Visual Infinite keeps a separate streak for Easy, Normal, Hard, and Challenger, and for Pixelated and Zoomed. Classic and Encore keep Daily and Infinite apart.',
                answer: (
                    <p>
                        Yes. Visual Infinite keeps a separate streak for Easy,
                        Normal, Hard, and Challenger, and for Pixelated and
                        Zoomed. Classic and Encore keep Daily and Infinite
                        apart.
                    </p>
                ),
            },
            {
                question: 'How do I show up on the leaderboard?',
                plainAnswer:
                    'Sign in and choose a nickname on your profile. Guests and accounts without a nickname are left off. The leaderboard has Visual Daily, Visual Infinite, Hangul, Classic, Encore Daily, Encore Infinite, Duels, and Party. Streak boards use your best streak. Encore Infinite uses points as the tiebreaker when streaks are equal. Ranked appears after 5 placement games. Duel win rate appears after 10 duels. Party win rate appears after 10 party games.',
                answer: (
                    <p>
                        Sign in and choose a nickname on your{' '}
                        <Link href='/profile' className='underline'>
                            profile
                        </Link>
                        . Guests and accounts without a nickname are left off.
                        The{' '}
                        <Link href='/leaderboard' className='underline'>
                            leaderboard
                        </Link>{' '}
                        has Visual Daily, Visual Infinite, Hangul, Classic,
                        Encore Daily, Encore Infinite, Duels, and Party. Streak
                        boards use your best streak. Encore Infinite uses points
                        as the tiebreaker when streaks are equal. Ranked appears
                        after 5 placement games. Duel win rate appears after 10
                        duels. Party win rate appears after 10 party games.
                    </p>
                ),
            },
        ],
    },
    {
        title: 'Help',
        items: [
            {
                question: 'I found a bug or have an idea. How do I tell you?',
                plainAnswer:
                    'Open the menu and choose Feedback. You will see our replies to your ticket there too.',
                answer: (
                    <p>
                        Open the menu and choose <strong>Feedback</strong>.
                        You&apos;ll see our replies to your ticket there too.
                    </p>
                ),
            },
        ],
    },
]

const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: sections.flatMap((section) =>
        section.items.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.plainAnswer },
        }))
    ),
}

export default function FaqPage() {
    return (
        <main className='min-h-screen bg-white dark:bg-zinc-950'>
            <script
                type='application/ld+json'
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
            />
            <div className='mx-auto w-full max-w-2xl px-6 py-8'>
                <div className='mb-6 flex items-center justify-between'>
                    <Link
                        href='/'
                        className='flex h-8 items-center justify-center gap-2 rounded-full bg-gray-100 dark:bg-zinc-800 px-3 transition-colors hover:bg-gray-200 dark:hover:bg-zinc-700'
                    >
                        <svg
                            className='h-4 w-4 text-gray-600 dark:text-zinc-400'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                        >
                            <path
                                strokeLinecap='round'
                                strokeLinejoin='round'
                                strokeWidth={2}
                                d='M10 19l-7-7m0 0l7-7m-7 7h18'
                            />
                        </svg>
                        <span className='text-sm text-gray-600 dark:text-zinc-400'>
                            Back to game
                        </span>
                    </Link>
                    <Image
                        src='/images/idolguessr-logo.webp'
                        alt='IdolGuessr Logo'
                        width={150}
                        height={50}
                        className='h-10 w-auto dark:invert'
                    />
                </div>

                <h1
                    className={`${proximaNovaBold.className} text-4xl uppercase`}
                >
                    FAQ
                </h1>
                <p className='mt-2 text-gray-600 dark:text-zinc-400'>
                    Answers to the questions we get the most.
                </p>

                <div className='mt-8 space-y-8'>
                    {sections.map((section) => (
                        <section key={section.title}>
                            <h2
                                className={`${proximaNovaBold.className} mb-3 text-xl uppercase`}
                            >
                                {section.title}
                            </h2>
                            <div className='space-y-2'>
                                {section.items.map((item) => (
                                    <details
                                        key={item.question}
                                        className='group rounded-lg border border-gray-200 dark:border-zinc-700 transition-colors open:bg-gray-50 dark:open:bg-zinc-800'
                                    >
                                        <summary className='flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-bold [&::-webkit-details-marker]:hidden'>
                                            {item.question}
                                            <svg
                                                className='h-5 w-5 flex-shrink-0 text-gray-400 dark:text-zinc-500 transition-transform group-open:rotate-180'
                                                fill='none'
                                                stroke='currentColor'
                                                viewBox='0 0 24 24'
                                            >
                                                <path
                                                    strokeLinecap='round'
                                                    strokeLinejoin='round'
                                                    strokeWidth={2}
                                                    d='M19 9l-7 7-7-7'
                                                />
                                            </svg>
                                        </summary>
                                        <div className='px-4 pb-4 text-gray-600 dark:text-zinc-400'>
                                            {item.answer}
                                        </div>
                                    </details>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>

                <SiteFooter className='mt-12 border-t border-gray-200 pt-6 dark:border-zinc-800' />
            </div>
        </main>
    )
}
