import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import localFont from 'next/font/local'
import SiteFooter from '@/components/layout/SiteFooter'

const proximaNovaBold = localFont({
    src: '../../../public/fonts/proximanova_bold.otf',
})

export const metadata: Metadata = {
    title: 'Privacy Policy',
    description: 'Privacy policy for IdolGuessr.',
}

const heading = `${proximaNovaBold.className} text-xl uppercase text-black dark:text-white`
const subheading = `${proximaNovaBold.className} text-lg text-black dark:text-white`

const categories: {
    name: string
    collected: 'YES' | 'NO'
    examples: string
}[] = [
    {
        name: 'A. Identifiers',
        collected: 'YES',
        examples:
            'Account id, email address, nickname, and IP address in hosting and analytics logs.',
    },
    {
        name: 'B. Personal information as defined in the California Customer Records statute',
        collected: 'YES',
        examples:
            'Name and email address when you sign in with Google. We do not collect a postal address, phone number, education, employment history, or financial information.',
    },
    {
        name: 'C. Protected classification characteristics',
        collected: 'NO',
        examples:
            'We do not ask for gender, age, date of birth, race, ethnicity, or similar demographic data.',
    },
    {
        name: 'D. Commercial information',
        collected: 'NO',
        examples: 'We do not take payments or store purchase history.',
    },
    {
        name: 'E. Biometric information',
        collected: 'NO',
        examples: 'We do not collect fingerprints, face scans, or voiceprints.',
    },
    {
        name: 'F. Internet or other similar network activity',
        collected: 'YES',
        examples:
            'Pages measured by analytics, guesses, game results, Duels and Party matches, browser, device type, user agent, and advertising cookies or identifiers used by Google AdSense and its partners.',
    },
    {
        name: 'G. Geolocation data',
        collected: 'NO',
        examples:
            'We do not collect GPS or precise device location. An IP address in a log can only suggest a rough region.',
    },
    {
        name: 'H. Audio, electronic, visual, or similar information',
        collected: 'NO',
        examples: 'We do not collect photos, audio, or video that you record.',
    },
    {
        name: 'I. Professional or employment-related information',
        collected: 'NO',
        examples: 'We do not collect job titles or work history.',
    },
    {
        name: 'J. Education information',
        collected: 'NO',
        examples: 'We do not collect student records.',
    },
    {
        name: 'K. Inferences drawn to profile you',
        collected: 'NO',
        examples:
            'We store the game results you produce. IdolGuessr does not build advertising or demographic profiles. Google AdSense and its partners may use cookies or identifiers for personalized ads where that is permitted or where you have consented.',
    },
    {
        name: 'L. Sensitive personal information',
        collected: 'NO',
        examples:
            'We do not collect government identifiers, financial account details, precise location, or the contents of private messages outside the feedback you send us.',
    },
]

function Section({
    id,
    title,
    children,
}: {
    id?: string
    title?: string
    children: ReactNode
}) {
    return (
        <section id={id} className='space-y-3'>
            {title ? <h2 className={heading}>{title}</h2> : null}
            {children}
        </section>
    )
}

function ExternalLink({
    href,
    children,
}: {
    href: string
    children: ReactNode
}) {
    return (
        <a
            href={href}
            className='underline'
            target='_blank'
            rel='noopener noreferrer'
        >
            {children}
        </a>
    )
}

export default function PrivacyPolicyPage() {
    return (
        <main className='min-h-screen bg-white dark:bg-zinc-950'>
            <div className='mx-auto w-full max-w-2xl px-6 py-8'>
                <div className='mb-6 flex items-center justify-between'>
                    <Link
                        href='/'
                        className='flex h-8 items-center justify-center gap-2 rounded-full bg-gray-100 px-3 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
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
                    Privacy Policy
                </h1>
                <p className='mt-2 text-gray-600 dark:text-zinc-400'>
                    Last updated December 23, 2026
                </p>

                <div className='mt-8 space-y-8 text-gray-600 dark:text-zinc-400'>
                    <Section>
                        <p>
                            This notice explains how IdolGuessr (&quot;we&quot;,
                            &quot;us&quot;, or &quot;our&quot;) handles personal
                            information when you use{' '}
                            <ExternalLink href='https://idolguessr.fun/'>
                                https://idolguessr.fun
                            </ExternalLink>{' '}
                            (the &quot;Services&quot;). IdolGuessr is a web game
                            where you guess K-pop idols from photos. You can
                            also play with other people in Duels and Party.
                        </p>
                        <p>
                            <strong>Questions or concerns? </strong>
                            Email us at{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>
                            .
                        </p>
                    </Section>

                    <Section id='summary' title='Summary of key points'>
                        <p>
                            <strong>
                                What personal information do we process?{' '}
                            </strong>
                            An account id, your game progress, a nickname if you
                            set one, Duels and Party match activity, feedback
                            you send, and technical data such as your browser
                            and IP address. If you sign in with Google, we also
                            receive your email address, name, and profile
                            picture from Google.
                        </p>
                        <p>
                            <strong>
                                Do we process sensitive personal
                                information?{' '}
                            </strong>
                            No. We do not ask for information such as your
                            health, biometrics, finances, race, or precise
                            location.
                        </p>
                        <p>
                            <strong>
                                Do we collect information from third
                                parties?{' '}
                            </strong>
                            Only if you sign in with Google. Google then
                            provides the account details described above.
                        </p>
                        <p>
                            <strong>How do we use it? </strong>
                            To run the game, save progress, match you with other
                            players, show nicknames and scores, reply to
                            feedback, keep the site secure, measure how it is
                            used, and support the site with advertising.
                        </p>
                        <p>
                            <strong>Who do we share it with? </strong>
                            Supabase stores the database and accounts. Vercel
                            hosts the site. Google handles sign-in, Google
                            Analytics, and Google AdSense. AdSense and its
                            partners may use cookies, IP addresses, or other
                            identifiers to serve ads. Other players can see a
                            nickname and score on the leaderboard and in a
                            challenge. People in the same duel or party can see
                            your nickname, profile picture, and what happens in
                            that match.
                        </p>
                        <p>
                            <strong>Do we sell personal information? </strong>
                            No. We do not sell personal information. Google
                            AdSense and its partners may use cookies or
                            identifiers for personalized ads. Some US state
                            privacy laws treat that as sharing for
                            cross-context behavioral advertising. You can opt
                            out using the links in the cookies section.
                        </p>
                        <p>
                            <strong>How do you exercise your rights? </strong>
                            Email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>
                            . You can change your nickname on your profile.
                        </p>
                    </Section>

                    <Section id='toc' title='Table of contents'>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <a className='underline' href='#infocollect'>
                                    1. What information do we collect?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#infouse'>
                                    2. How do we use your information?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#legalbases'>
                                    3. What legal bases do we rely on?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#whoshare'>
                                    4. When and with whom do we share personal
                                    information?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#3pwebsites'>
                                    5. What is our stance on third-party
                                    websites?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#cookies'>
                                    6. Do we use cookies and other tracking
                                    technologies?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#sociallogins'>
                                    7. How do we handle Google sign-in?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#inforetain'>
                                    8. How long do we keep your information?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#infosafe'>
                                    9. How do we keep your information safe?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#infominors'>
                                    10. Do we collect information from children?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#privacyrights'>
                                    11. What are your privacy rights?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#DNT'>
                                    12. Controls for Do-Not-Track features
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#uslaws'>
                                    13. Do United States residents have specific
                                    privacy rights?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#policyupdates'>
                                    14. Do we make updates to this notice?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#contact'>
                                    15. How can you contact us about this
                                    notice?
                                </a>
                            </li>
                            <li>
                                <a className='underline' href='#request'>
                                    16. How can you review, update, or delete
                                    your information?
                                </a>
                            </li>
                        </ul>
                    </Section>

                    <Section
                        id='infocollect'
                        title='1. What information do we collect?'
                    >
                        <h3 id='personalinfo' className={subheading}>
                            Information you provide
                        </h3>
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            Opening the game creates an anonymous account.
                            Signing in with Google, choosing a nickname, and
                            sending feedback add the details below.
                        </p>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                An account id, created automatically so progress
                                can be saved. A guest account has no email
                                address and no password.
                            </li>
                            <li>
                                A nickname you choose. It is shown with your
                                scores, and to the people in a duel or party
                                with you.
                            </li>
                            <li>
                                Feedback messages you send, stored with your
                                account.
                            </li>
                            <li>
                                A display name submitted with a challenge
                                result, which is your nickname when you are
                                signed in.
                            </li>
                        </ul>
                        <p>
                            <strong>Sensitive information. </strong>
                            We do not process sensitive information.
                        </p>

                        <h3 className={subheading}>Information from Google</h3>
                        <p>
                            If you sign in with Google, Google gives us your
                            email address, name, and profile picture. We store
                            the picture address on your profile and can show it
                            to people in your duel or party and on the
                            leaderboard. We do not receive your Google contacts
                            or friends.
                        </p>

                        <h3 className={subheading}>
                            Information collected while you play
                        </h3>
                        <p>
                            We store guesses, whether a guess was right,
                            streaks, daily results, unlimited and hangul
                            progress, active games, challenge progress and
                            results, and settings such as difficulty, theme, and
                            filters. In Duels and Party we also store the lobby
                            or match, your team, each guess in that match,
                            whether it was right and how long it took, health
                            and round results, a ranked rating when you play
                            Ranked, and whether you leave or forfeit.
                        </p>
                        <p>
                            People in the same match can see your nickname and
                            profile picture, your team, and that you guessed,
                            including whether the guess was right and how long
                            it took. They do not see the idol name you typed.
                            After the match they can see the result, including
                            health and how many answers you got right. Quick
                            match and Party can be played as a guest. Ranked
                            needs a signed-in account with a nickname.
                        </p>
                        <p>
                            When a guess is saved we also store the browser, a
                            general device type, and the user agent string.
                        </p>

                        <h3 className={subheading}>
                            Information collected automatically
                        </h3>
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            Hosting, analytics, and advertising receive
                            technical data about the visit.
                        </p>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <em>Log and usage data. </em>
                                Vercel, which hosts the site, and the analytics
                                tools below can receive your IP address, browser
                                type, pages viewed, referring address, and the
                                time of the visit. When ads are served, Google
                                AdSense and its partners may also receive the
                                page address, IP address, and cookie or
                                identifier data, and may place or read cookies
                                or use web beacons on your browser.
                            </li>
                            <li>
                                <em>Device data. </em>
                                Browser and device type, as described above. We
                                do not collect hardware identifiers, your mobile
                                carrier, or crash dumps.
                            </li>
                            <li>
                                <em>Location. </em>
                                We do not use GPS and we do not ask for a device
                                location permission. An IP address can indicate
                                a rough region. Turning off location services on
                                your phone does not change the game.
                            </li>
                        </ul>
                    </Section>

                    <Section
                        id='infouse'
                        title='2. How do we use your information?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            We use it to run IdolGuessr. The site is supported
                            through advertising.
                        </p>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <strong>Accounts. </strong>To create a guest
                                account, sign you in with Google, and link guest
                                progress to that Google account.
                            </li>
                            <li>
                                <strong>The game. </strong>To save progress,
                                scores, streaks, and settings, and to show the
                                game you asked to play.
                            </li>
                            <li>
                                <strong>Multiplayer. </strong>To place you in a
                                Quick match or Ranked duel, to host or join a
                                Party lobby, to run the match, and to show that
                                match to the people in it.
                            </li>
                            <li>
                                <strong>Public results. </strong>To show your
                                nickname and streak on the leaderboard, your
                                nickname and results to people who open the same
                                challenge, and your nickname, profile picture,
                                and match activity to people in the same duel or
                                party. Ranked and duel leaderboards also show
                                your record when you qualify.
                            </li>
                            <li>
                                <strong>Feedback. </strong>To read and reply to
                                messages you send us.
                            </li>
                            <li>
                                <strong>Security. </strong>To protect accounts
                                and look into abuse.
                            </li>
                            <li>
                                <strong>Usage. </strong>To understand which
                                pages and modes are used, through Google
                                Analytics and PostHog.
                            </li>
                            <li>
                                <strong>Advertising. </strong>To show ads
                                through Google AdSense. Those ads may be
                                personalized where that is permitted or where
                                you have consented.
                            </li>
                        </ul>
                        <p>
                            We do not send marketing email. Google AdSense and
                            its partners may serve personalized ads where that
                            is permitted or where you have consented.
                        </p>
                    </Section>

                    <Section
                        id='legalbases'
                        title='3. What legal bases do we rely on?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            We process information to provide the game, because
                            you sign in with Google, for our legitimate interest
                            in running and protecting the site, or because the
                            law requires it.
                        </p>
                        <h3 className={subheading}>
                            European Economic Area, United Kingdom, and
                            Switzerland
                        </h3>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <strong>Contract. </strong>Providing the game
                                and saving the progress you ask us to keep.
                            </li>
                            <li>
                                <strong>Legitimate interests. </strong>Securing
                                the service, answering feedback, and measuring
                                how the game is used so we can maintain it. We
                                do not use this basis to advertise.
                            </li>
                            <li>
                                <strong>Consent. </strong>Google sign-in. You
                                can sign out, and you can email us to withdraw
                                consent where we rely on it. See{' '}
                                <a
                                    className='underline'
                                    href='#withdrawconsent'
                                >
                                    withdrawing your consent
                                </a>
                                . Advertising cookies, personalized ads from
                                Google AdSense, and analytics cookies from
                                Google Analytics 4 and PostHog rely on opt-in
                                consent. You can change advertising cookie
                                choices using the opt-out links in the{' '}
                                <a className='underline' href='#cookies'>
                                    cookies section
                                </a>
                                .
                            </li>
                            <li>
                                <strong>Legal obligation. </strong>Keeping or
                                disclosing information when the law requires it.
                            </li>
                        </ul>
                        <h3 className={subheading}>Canada</h3>
                        <p>
                            We process information with your consent, including
                            consent implied by playing, and where Canadian law
                            allows processing without consent for security or a
                            legal duty. You can withdraw consent by emailing{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>
                            .
                        </p>
                    </Section>

                    <Section
                        id='whoshare'
                        title='4. When and with whom do we share personal information?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            We share it with the companies that host, measure,
                            and advertise on the game, and we show nicknames and
                            scores to other players.
                        </p>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <strong>Supabase. </strong>Stores accounts,
                                profiles, game progress, guesses, and feedback.
                            </li>
                            <li>
                                <strong>Vercel. </strong>Hosts the website and
                                keeps server logs.
                            </li>
                            <li>
                                <strong>Google. </strong>Provides Google sign-in,
                                Google Analytics, and Google AdSense.
                            </li>
                            <li>
                                <strong>PostHog. </strong>Receives your account
                                ID, email, and nickname when you are signed in.
                                In the EEA, the UK, and Switzerland this happens
                                only with your consent.
                            </li>
                            <li>
                                <strong>Other players. </strong>If you are
                                signed in and have a nickname, the leaderboard
                                shows that nickname, your profile picture, and
                                your best streak, ranked rating, or duel record,
                                depending on the board. People with a challenge
                                link can see the nickname and results submitted
                                for that challenge. People in the same duel or
                                party can see your nickname, profile picture,
                                team, and the match activity described above.
                                You choose who receives a party invite link.
                            </li>
                            <li>
                                <strong>Legal and safety. </strong>We may
                                disclose information if the law requires it, or
                                to investigate abuse of the game.
                            </li>
                            <li>
                                <strong>Business transfers. </strong>We may
                                transfer information if IdolGuessr is sold,
                                merged, or reorganized.
                            </li>
                        </ul>
                        <p>We do not sell personal information.</p>
                    </Section>

                    <Section
                        id='3pwebsites'
                        title='5. What is our stance on third-party websites?'
                    >
                        <p>
                            The site links to other websites, including
                            Google&apos;s. We do not control those sites, and
                            this notice does not cover them. Third-party ads on
                            the game are served through Google AdSense.
                        </p>
                    </Section>

                    <Section
                        id='cookies'
                        title='6. Do we use cookies and other tracking technologies?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            We use cookies and browser storage to keep you
                            signed in, remember the theme, measure visits, and
                            serve ads. Third-party vendors, including Google,
                            use cookies to serve ads based on prior visits to
                            IdolGuessr or other websites.
                        </p>
                        <ul className='list-disc space-y-2 pl-5'>
                            <li>
                                <strong>Theme. </strong>A cookie named
                                idol-guessr-theme, kept for about a year, so
                                light or dark mode can load before the page
                                appears.
                            </li>

                            <li>
                                <strong>Sign-in. </strong>Supabase
                                authentication cookies that keep your session.
                            </li>
                            <li>
                                <strong>Google Analytics. </strong>Cookies from
                                Google Analytics 4.
                            </li>
                            <li>
                                <strong>Google AdSense. </strong>Advertising
                                cookies and similar identifiers from Google and
                                its partners, used to serve, measure, and
                                personalize ads. Third parties may place and
                                read cookies on your browser, or use web beacons
                                or IP addresses, as a result of ads on this
                                site.
                            </li>
                            <li>
                                <strong>Browser storage. </strong>Preferences on
                                your device, such as idols you have already
                                seen.
                            </li>
                        </ul>
                        <p>
                            Third-party vendors, including Google, use cookies
                            to serve ads based on a user&apos;s prior visits to
                            IdolGuessr or other websites.
                        </p>
                        <p>
                            Google&apos;s use of advertising cookies enables it
                            and its partners to serve ads based on visits to
                            IdolGuessr and/or other sites on the Internet.
                        </p>
                        <p>
                            You may opt out of personalized advertising by
                            visiting{' '}
                            <ExternalLink href='https://myadcenter.google.com/'>
                                My Ad Center
                            </ExternalLink>{' '}
                            or{' '}
                            <ExternalLink href='https://adssettings.google.com/'>
                                Google Ad Settings
                            </ExternalLink>
                            . You may also opt out of some third-party
                            vendors&apos; use of cookies for personalized
                            advertising by visiting{' '}
                            <ExternalLink href='https://www.aboutads.info/choices/'>
                                YourAdChoices
                            </ExternalLink>
                            . Google explains how it uses information from sites
                            that use its services in{' '}
                            <ExternalLink href='https://policies.google.com/technologies/partner-sites'>
                                How Google uses information from sites or apps
                                that use our services
                            </ExternalLink>
                            .
                        </p>
                        <p>
                            You can block or delete cookies in your browser.
                            Blocking them can sign you out or reset the theme.
                            To opt out of Google Analytics in the browser, you
                            can use{' '}
                            <ExternalLink href='https://tools.google.com/dlpage/gaoptout'>
                                Google&apos;s opt-out add-on
                            </ExternalLink>
                            . Google describes its own practices in the{' '}
                            <ExternalLink href='https://policies.google.com/privacy'>
                                Google Privacy Policy
                            </ExternalLink>
                            .
                        </p>
                    </Section>

                    <Section
                        id='sociallogins'
                        title='7. How do we handle Google sign-in?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            Google is the only social login. We use it to
                            identify your account.
                        </p>
                        <p>
                            If you choose Google, we receive your email address,
                            name, and profile picture. We use them to create or
                            link your account and to show your picture on your
                            profile, in a duel or party, and on the leaderboard.
                            We do not receive a friends list, and we do not
                            offer Facebook or X login.
                        </p>
                        <p>
                            Our use of information received from Google APIs
                            follows the{' '}
                            <ExternalLink href='https://developers.google.com/terms/api-services-user-data-policy'>
                                Google API Services User Data Policy
                            </ExternalLink>
                            , including the{' '}
                            <ExternalLink href='https://developers.google.com/terms/api-services-user-data-policy#limited-use'>
                                Limited Use requirements
                            </ExternalLink>
                            . Google&apos;s own use of your account is covered
                            by Google&apos;s privacy policy, not this one.
                        </p>
                    </Section>

                    <Section
                        id='inforetain'
                        title='8. How long do we keep your information?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            We keep account and game data while the account
                            exists.
                        </p>
                        <p>
                            Guest play uses an account too. Duel and party
                            results are kept with that account. Email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>{' '}
                            if you want it deleted. We then delete it from the
                            active database. We may keep a specific record
                            longer when we need it for security, abuse
                            prevention, or a legal duty. Copies in backups
                            remain until those backups expire.
                        </p>
                    </Section>

                    <Section
                        id='infosafe'
                        title='9. How do we keep your information safe?'
                    >
                        <p>
                            Account data is stored in Supabase with access rules
                            that limit players to their own records, except for
                            information this notice says other players can see,
                            such as a leaderboard nickname or a duel you joined.
                            No transmission or storage on
                            the internet is completely secure.
                        </p>
                    </Section>

                    <Section
                        id='infominors'
                        title='10. Do we collect information from children?'
                    >
                        <p>
                            <strong>
                                <em>In short: </em>
                            </strong>
                            The game does not ask your age, and it is not
                            directed at children under 13.
                        </p>
                        <p>
                            We do not knowingly collect personal information
                            from children under 13. If you believe we have,
                            email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>{' '}
                            and we will delete that account.
                        </p>
                    </Section>

                    <Section
                        id='privacyrights'
                        title='11. What are your privacy rights?'
                    >
                        <p>
                            Depending on where you live, including the European
                            Economic Area, the United Kingdom, Switzerland,
                            Canada, and some US states, you may have the right
                            to access, correct, or delete your personal
                            information, restrict or object to certain
                            processing, and receive a copy. We do not make
                            decisions about you that produce legal effects
                            solely by automated means.
                        </p>
                        <p>
                            Email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>{' '}
                            to use these rights. You can change your nickname on
                            your profile page. There is no separate contact
                            form.
                        </p>
                        <p>
                            If you are in the EEA or the UK, you can also
                            complain to your{' '}
                            <ExternalLink href='https://www.edpb.europa.eu/about-edpb/about-edpb/members_en'>
                                data protection authority
                            </ExternalLink>{' '}
                            or the{' '}
                            <ExternalLink href='https://ico.org.uk/make-a-complaint/'>
                                UK Information Commissioner&apos;s Office
                            </ExternalLink>
                            . If you are in Switzerland, you can contact the{' '}
                            <ExternalLink href='https://www.edoeb.admin.ch/en'>
                                Federal Data Protection and Information
                                Commissioner
                            </ExternalLink>
                            .
                        </p>
                        <p id='withdrawconsent'>
                            <strong>Withdrawing your consent. </strong>
                            Where we rely on consent, you can withdraw it by
                            emailing us. That does not affect processing that
                            already happened, or processing we do on another
                            lawful basis, such as providing the game.
                        </p>
                        <h3 className={subheading}>Account information</h3>
                        <p>
                            You can update your nickname while signed in. To
                            delete the account, email us. We will delete it from
                            the active database. We may retain a specific record
                            for security, abuse prevention, or a legal duty, as
                            described above.
                        </p>
                    </Section>

                    <Section
                        id='DNT'
                        title='12. Controls for Do-Not-Track features'
                    >
                        <p>
                            The game does not respond to the Do Not Track
                            browser signal, or to other automatic signals that
                            ask sites not to track you. Google Analytics and
                            Google AdSense still load. There is no common
                            standard that we apply for these signals.
                        </p>
                    </Section>

                    <Section
                        id='uslaws'
                        title='13. Do United States residents have specific privacy rights?'
                    >
                        <p>
                            Residents of states with consumer privacy laws,
                            including California, Colorado, Connecticut,
                            Delaware, Florida, Indiana, Iowa, Kentucky,
                            Maryland, Minnesota, Montana, Nebraska, New
                            Hampshire, New Jersey, Oregon, Rhode Island,
                            Tennessee, Texas, Utah, and Virginia, may have the
                            right to access, correct, delete, and obtain a copy
                            of personal information, and to appeal a refusal.
                            Email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>{' '}
                            to make a request or an appeal. We may need to
                            confirm that the request comes from you.
                        </p>
                        <h3 className={subheading}>
                            Categories collected in the past 12 months
                        </h3>
                        <p>
                            The list uses the California category names.
                            &quot;YES&quot; means we collected something in that
                            category. It does not mean we collected every
                            example the law lists for that category.
                        </p>
                        <ul className='space-y-3'>
                            {categories.map((category) => (
                                <li key={category.name}>
                                    <p className='font-bold text-black dark:text-white'>
                                        {category.name}{' '}
                                        <span className='text-pink-400'>
                                            {category.collected}
                                        </span>
                                    </p>
                                    <p>{category.examples}</p>
                                </li>
                            ))}
                        </ul>
                        <p>
                            We have not sold personal information. Service
                            providers and the public nickname and score displays
                            described above are not a sale.
                        </p>
                        <p>
                            Google AdSense and its partners may use cookies, IP
                            addresses, and similar identifiers to serve
                            personalized ads based on visits to IdolGuessr or
                            other sites. Under some US state privacy laws, that
                            use can count as sharing personal information for
                            cross-context behavioral advertising. You can opt
                            out of personalized advertising by visiting{' '}
                            <ExternalLink href='https://myadcenter.google.com/'>
                                My Ad Center
                            </ExternalLink>
                            ,{' '}
                            <ExternalLink href='https://adssettings.google.com/'>
                                Google Ad Settings
                            </ExternalLink>
                            , or{' '}
                            <ExternalLink href='https://www.aboutads.info/choices/'>
                                YourAdChoices
                            </ExternalLink>
                            . You can also email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>{' '}
                            to ask us to honor an opt-out of that sharing.
                        </p>
                        <p>
                            We do not disclose personal information to third
                            parties for their own direct marketing.
                            California&apos;s Shine the Light law therefore has
                            no categories or third parties for us to list.
                        </p>
                    </Section>

                    <Section
                        id='policyupdates'
                        title='14. Do we make updates to this notice?'
                    >
                        <p>
                            We update this page when our practices change. The
                            date at the top is the latest revision. If a change
                            is material, we will post the updated notice here.
                        </p>
                    </Section>

                    <Section
                        id='contact'
                        title='15. How can you contact us about this notice?'
                    >
                        <p>
                            Email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>
                            .
                        </p>
                        <p>IdolGuessr</p>
                        <p>Netherlands</p>
                    </Section>

                    <Section
                        id='request'
                        title='16. How can you review, update, or delete your information?'
                    >
                        <p>
                            Change your nickname on your profile. For access,
                            correction, or deletion of the rest, email{' '}
                            <ExternalLink href='mailto:idolguessr@gmail.com'>
                                idolguessr@gmail.com
                            </ExternalLink>
                            .
                        </p>
                    </Section>
                </div>

                <SiteFooter className='mt-12 border-t border-gray-200 pt-6 dark:border-zinc-800' />
            </div>
        </main>
    )
}
