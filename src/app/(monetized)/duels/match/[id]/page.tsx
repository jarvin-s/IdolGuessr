'use client'

import { useParams, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { useAuth } from '@/components/auth/AuthProvider'
import DuelClassicBoard from '@/components/duels/DuelClassicBoard'
import DuelEncoreBoard from '@/components/duels/DuelEncoreBoard'
import DuelFoundModal from '@/components/duels/DuelFoundModal'
import PartyGetReady, {
    partyCountdownLabel,
} from '@/components/duels/PartyGetReady'
import DuelButton from '@/components/duels/DuelButton'
import DuelGuessInput from '@/components/duels/DuelGuessInput'
import DuelHud from '@/components/duels/DuelHud'
import DuelResultModal from '@/components/duels/DuelResultModal'
import DuelRoundImage from '@/components/duels/DuelRoundImage'
import VisualGuessIndicator, {
    visualGuessSlots,
} from '@/components/game/VisualGuessIndicator'
import MatchCountdown from '@/components/duels/MatchCountdown'
import RoundResultOverlay from '@/components/duels/RoundResultOverlay'
import { MAX_GUESSES } from '@/lib/duels/constants'
import { getDuelLobby } from '@/lib/duels/api'
import { duelRematchKey } from '@/hooks/useDuelLobby'
import { useDuelMatch } from '@/hooks/useDuelMatch'
import type {
    DuelPlayer,
    DuelRoundResult,
    GuessFeedItem,
} from '@/lib/duels/types'
import PinkButton from '@/components/ui/PinkButton'

function wrongGuessIds(
    feed: GuessFeedItem[],
    roundNo: number | undefined,
    doneIds: string[],
    correctIds: string[]
) {
    if (!roundNo) return []
    const ids = new Set<string>()
    for (const item of feed) {
        const parts = item.id.split(':')
        const itemRound = Number(parts[parts.length - 2])
        if (itemRound !== roundNo) continue
        if (item.text.toLowerCase().includes('guessed wrong'))
            ids.add(item.userId)
    }
    for (const id of doneIds) {
        if (!correctIds.includes(id)) ids.add(id)
    }
    for (const id of correctIds) ids.delete(id)
    return [...ids]
}

const HP_FALLBACK_MS = 5500

function useDisplayedHp(
    teamHp: [number, number] | null,
    result: DuelRoundResult | null
) {
    const [shown, setShown] = useState<[number, number]>(teamHp ?? [0, 0])
    const [hitting, setHitting] = useState(false)
    const seen = useRef<number | null>(null)
    const appliedRound = useRef<number | null>(null)
    const hpRef = useRef(teamHp)
    hpRef.current = teamHp
    const resultNo = result?.round_no ?? 0
    const damage = result?.damage ?? 0
    const resultNoRef = useRef(resultNo)
    const damageRef = useRef(damage)
    resultNoRef.current = resultNo
    damageRef.current = damage
    const hpKey = teamHp ? `${teamHp[0]}:${teamHp[1]}` : ''

    const apply = useRef(() => {})
    apply.current = () => {
        const nextHp = hpRef.current
        const round = resultNoRef.current
        if (!nextHp || appliedRound.current === round) return
        appliedRound.current = round
        seen.current = round
        setShown(nextHp)
        if (damageRef.current <= 0) return
        setHitting(true)
        window.setTimeout(() => setHitting(false), 600)
    }

    useEffect(() => {
        const nextHp = hpRef.current
        if (!nextHp) return
        if (seen.current === null || resultNo <= seen.current || damage <= 0) {
            seen.current = resultNo
            appliedRound.current = resultNo
            setShown(nextHp)
            return
        }
        const timer = window.setTimeout(() => apply.current(), HP_FALLBACK_MS)
        return () => window.clearTimeout(timer)
    }, [hpKey, resultNo, damage])

    return { shown, hitting, apply: () => apply.current() }
}

function opponentLabel(players: DuelPlayer[], myTeam: 1 | 2) {
    const names = players
        .filter((player) => !player.left && player.team !== myTeam)
        .map((player) => player.nickname.trim())
        .filter(Boolean)
    return names.length > 0 ? names.join(' & ') : 'Opponent'
}

function WaitingForPlayers({ players }: { players: DuelPlayer[] }) {
    const active = players.filter((player) => !player.left)
    const ready = active.filter((player) => player.ready).length
    return (
        <div className='absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/60 p-4 text-center text-white'>
            <p className='text-lg font-bold tracking-[0.14em] uppercase'>
                Waiting for players
            </p>
            <p className='text-sm text-white/80'>
                {ready}/{active.length} ready
            </p>
            <ul className='space-y-1.5'>
                {active.map((player) => (
                    <li
                        key={player.user_id}
                        className='flex items-center justify-center gap-2 text-sm'
                    >
                        <span
                            className={`h-2 w-2 rounded-full ${player.ready ? 'bg-emerald-400' : 'bg-white/40'}`}
                            aria-hidden
                        />
                        <span>{player.nickname}</span>
                        <span className='sr-only'>
                            {player.ready ? 'ready' : 'loading'}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default function DuelMatchPage() {
    const params = useParams()
    const router = useRouter()
    const { profile } = useAuth()
    const matchId = String(params.id ?? '')
    const match = useDuelMatch(matchId)
    const [confirmLeave, setConfirmLeave] = useState(false)
    const [rematchCode, setRematchCode] = useState<string | null>(null)
    const [matchOriginReady, setMatchOriginReady] = useState(false)
    const [partyHostId, setPartyHostId] = useState('')
    const [showPartyGo, setShowPartyGo] = useState(false)
    const openingCountdownRef = useRef(false)
    const selfId = profile?.id ?? ''
    const displayed = useDisplayedHp(
        match.state?.team_hp ?? null,
        match.state?.last_result ?? null
    )

    useEffect(() => {
        setRematchCode(window.sessionStorage.getItem(duelRematchKey(matchId)))
        setMatchOriginReady(true)
    }, [matchId])

    useEffect(() => {
        if (!rematchCode) {
            setPartyHostId('')
            return
        }
        let cancelled = false
        void getDuelLobby(rematchCode)
            .then((lobby) => {
                if (!cancelled) setPartyHostId(lobby.host_id)
            })
            .catch(() => {
                if (!cancelled) setPartyHostId('')
            })
        return () => {
            cancelled = true
        }
    }, [rematchCode])

    useEffect(() => {
        if (match.phase === 'loading' || match.phase === 'finished') return
        const onLeave = (event: BeforeUnloadEvent) => {
            event.preventDefault()
            event.returnValue = ''
        }
        window.addEventListener('beforeunload', onLeave)
        return () => window.removeEventListener('beforeunload', onLeave)
    }, [match.phase])

    const openingRound =
        (match.state?.current_round?.round_no ?? 0) === 1 &&
        !match.state?.last_result
    const fromParty = matchOriginReady && !!rematchCode

    useEffect(() => {
        if (fromParty && openingRound && match.phase === 'countdown') {
            openingCountdownRef.current = true
            return
        }
        if (
            openingCountdownRef.current &&
            fromParty &&
            openingRound &&
            match.phase === 'playing'
        ) {
            openingCountdownRef.current = false
            setShowPartyGo(true)
            const timer = window.setTimeout(() => setShowPartyGo(false), 700)
            return () => window.clearTimeout(timer)
        }
    }, [fromParty, openingRound, match.phase])

    const state = match.state
    if (match.error && !state) {
        return (
            <main className='flex flex-col items-center px-4 py-16 text-center'>
                <p>{match.error}</p>
                <button
                    type='button'
                    onClick={() => router.push('/')}
                    className='mt-4 cursor-pointer rounded-full bg-pink-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-pink-700'
                >
                    Back to main menu
                </button>
            </main>
        )
    }
    if (!state) {
        return (
            <main className='px-4 py-16 text-center text-sm text-zinc-500'>
                Loading duel…
            </main>
        )
    }

    const round = state.current_round
    const classic = state.config.game_mode === 'classic'
    const song = state.config.game_mode === 'encore'
    const showOverlay =
        (match.phase === 'intermission' || match.phase === 'final_result') &&
        !!state.last_result
    const showResult = match.phase === 'finished'
    const solved = !!selfId && !!round && round.correct_players.includes(selfId)
    const idol = round?.idol
    const playing = match.phase === 'playing' || match.phase === 'resolving'
    const showFound =
        matchOriginReady &&
        openingRound &&
        (match.phase === 'waiting' || match.phase === 'countdown')
    const showPartyReady = fromParty && (showFound || showPartyGo)
    const showCountdown = match.phase === 'countdown' && !openingRound
    const showWaiting = match.phase === 'waiting' && !showFound
    const showLiveImage = !!idol && playing
    const preloadNext =
        !!idol &&
        (showWaiting ||
            showCountdown ||
            showFound ||
            match.phase === 'intermission')

    const partyReadyScreen = (
        <AnimatePresence>
            {showPartyReady ? (
                <PartyGetReady
                    key='party-get-ready'
                    players={state.players}
                    myTeam={state.my_team}
                    selfId={selfId}
                    hostId={partyHostId}
                    config={state.config}
                    countdown={partyCountdownLabel(
                        match.secondsUntilStart,
                        match.phase === 'countdown',
                        showPartyGo
                    )}
                    onForfeit={() => setConfirmLeave(true)}
                />
            ) : null}
        </AnimatePresence>
    )

    if (showResult) {
        return (
            <>
                <DuelResultModal
                    winnerTeam={state.winner_team}
                    myTeam={state.my_team}
                    players={state.players}
                    teamHp={state.team_hp}
                    selfId={selfId}
                    hostId={partyHostId || undefined}
                    config={state.config}
                    stats={state.player_stats}
                    abandoned={state.status === 'abandoned'}
                    ranked={match.ranked}
                    onRematch={
                        rematchCode
                            ? () => router.push(`/party/${rematchCode}`)
                            : undefined
                    }
                    onHome={() => router.push('/')}
                />
                {partyReadyScreen}
            </>
        )
    }

    return (
        <>
            {showPartyReady ? null : (
                <main
                    className={`relative mx-auto flex min-h-dvh flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-4 ${
                        classic ? 'max-w-7xl' : 'max-w-3xl'
                    }`}
                >
                    {match.reconnecting ? (
                        <div
                            className='flex flex-col items-center gap-2 text-center'
                            role='status'
                        >
                            <p className='text-xs font-semibold text-amber-600 dark:text-amber-300'>
                                Connection lost
                            </p>
                            <DuelButton
                                onClick={() => match.reconnect()}
                                className='px-4 py-1 text-sm'
                            >
                                Reconnect
                            </DuelButton>
                        </div>
                    ) : null}
                    {state.status === 'active' ? (
                        <div
                            className={`flex justify-end ${showFound ? 'relative z-[650]' : ''}`}
                        >
                            <PinkButton
                                onClick={() => setConfirmLeave(true)}
                                className='w-[150px]'
                            >
                                Forfeit
                            </PinkButton>
                        </div>
                    ) : null}
                    <DuelHud
                        players={state.players}
                        myTeam={state.my_team}
                        teamHp={displayed.shown}
                        secondsLeft={
                            playing
                                ? match.secondsLeft
                                : state.config.round_seconds
                        }
                        multiplier={round?.multiplier ?? 1}
                        roundNo={
                            round?.round_no ?? state.last_result?.round_no ?? 1
                        }
                        playerOnline={match.playerOnline}
                        reconnecting={match.reconnecting}
                        correctIds={round?.correct_players ?? []}
                        wrongIds={wrongGuessIds(
                            match.feed,
                            round?.round_no,
                            round?.players_done ?? [],
                            round?.correct_players ?? []
                        )}
                        pressured={match.pressured}
                        untimed={match.untimed}
                        party={fromParty}
                        shakeTeam={
                            displayed.hitting
                                ? (state.last_result?.damaged_team ?? null)
                                : null
                        }
                    />
                    <div
                        className={`mx-auto flex w-full min-w-0 flex-1 flex-col gap-3 sm:gap-4 ${
                            classic ? '' : 'max-w-md'
                        }`}
                    >
                        {classic ? (
                            <div
                                className={`relative w-full ${playing && round ? '' : 'min-h-[70vh]'}`}
                            >
                                {playing && round ? (
                                    <DuelClassicBoard
                                        config={state.config}
                                        feedback={round.my_feedback ?? []}
                                        disabled={match.phase !== 'playing'}
                                        solved={solved}
                                        roundNo={round.round_no}
                                        onGuess={async (candidate) => {
                                            await match.submitClassicGuess(
                                                candidate.id
                                            )
                                        }}
                                    />
                                ) : (
                                    <div className='min-h-[70vh] w-full rounded-lg bg-zinc-100 dark:bg-zinc-800' />
                                )}
                                {showWaiting ? (
                                    <WaitingForPlayers
                                        players={state.players}
                                    />
                                ) : null}
                                {showCountdown ? (
                                    <MatchCountdown
                                        secondsToStart={match.secondsLeft}
                                        multiplier={round?.multiplier ?? 1}
                                    />
                                ) : null}
                                {showOverlay && state.last_result ? (
                                    <RoundResultOverlay
                                        result={state.last_result}
                                        players={state.players}
                                        myTeam={state.my_team}
                                        imageMode={state.config.image_mode}
                                        variant='slow'
                                        onDamageApplied={displayed.apply}
                                    />
                                ) : null}
                            </div>
                        ) : song ? (
                            <div
                                className={`relative w-full ${playing && round ? '' : 'min-h-[70vh]'}`}
                            >
                                {playing && round?.encore ? (
                                    <DuelEncoreBoard
                                        encore={round.encore}
                                        config={state.config}
                                        feedback={round.my_feedback ?? []}
                                        disabled={match.phase !== 'playing'}
                                        solved={solved}
                                        done={round.my_done}
                                        roundNo={round.round_no}
                                        onGuess={async (track) => {
                                            await match.submitEncoreGuess(
                                                track.id
                                            )
                                        }}
                                        onSkip={async () => {
                                            await match.submitEncoreGuess(null)
                                        }}
                                    />
                                ) : (
                                    <div className='min-h-[70vh] w-full rounded-lg bg-zinc-100 dark:bg-zinc-800' />
                                )}
                                {showWaiting ? (
                                    <WaitingForPlayers
                                        players={state.players}
                                    />
                                ) : null}
                                {showCountdown ? (
                                    <MatchCountdown
                                        secondsToStart={match.secondsLeft}
                                        multiplier={round?.multiplier ?? 1}
                                    />
                                ) : null}
                                {showOverlay && state.last_result ? (
                                    <RoundResultOverlay
                                        result={state.last_result}
                                        players={state.players}
                                        myTeam={state.my_team}
                                        imageMode={state.config.image_mode}
                                        variant='slow'
                                        onDamageApplied={displayed.apply}
                                    />
                                ) : null}
                            </div>
                        ) : (
                            <>
                                <div className='relative mx-auto aspect-square w-full max-w-[min(100%,calc(100svh-16rem))]'>
                                    {showLiveImage && idol ? (
                                        <DuelRoundImage
                                            idol={idol}
                                            imageMode={state.config.image_mode}
                                            guessesUsed={
                                                round?.my_guesses.length ?? 0
                                            }
                                            maxGuesses={
                                                round?.max_guesses ??
                                                MAX_GUESSES
                                            }
                                            revealed={
                                                match.phase === 'resolving' ||
                                                solved
                                            }
                                        />
                                    ) : (
                                        <div className='aspect-square w-full rounded-lg bg-zinc-800' />
                                    )}
                                    {preloadNext && idol ? (
                                        <div
                                            className='pointer-events-none absolute h-px w-px overflow-hidden opacity-0'
                                            aria-hidden
                                        >
                                            <DuelRoundImage
                                                idol={idol}
                                                imageMode={
                                                    state.config.image_mode
                                                }
                                                guessesUsed={0}
                                                maxGuesses={
                                                    round?.max_guesses ??
                                                    MAX_GUESSES
                                                }
                                                revealed={false}
                                            />
                                        </div>
                                    ) : null}
                                    {showWaiting ? (
                                        <WaitingForPlayers
                                            players={state.players}
                                        />
                                    ) : null}
                                    {showCountdown ? (
                                        <MatchCountdown
                                            secondsToStart={match.secondsLeft}
                                            multiplier={round?.multiplier ?? 1}
                                        />
                                    ) : null}
                                    {showOverlay && state.last_result ? (
                                        <RoundResultOverlay
                                            result={state.last_result}
                                            players={state.players}
                                            myTeam={state.my_team}
                                            imageMode={state.config.image_mode}
                                            variant='slow'
                                            onDamageApplied={displayed.apply}
                                        />
                                    ) : null}
                                    {round && playing ? (
                                        <VisualGuessIndicator
                                            guesses={visualGuessSlots(
                                                round.my_guesses,
                                                round.max_guesses ??
                                                    MAX_GUESSES,
                                                solved
                                            )}
                                            guessNames={round.my_guesses}
                                        />
                                    ) : null}
                                </div>
                                {round &&
                                !showResult &&
                                match.phase !== 'final_result' ? (
                                    <DuelGuessInput
                                        onSubmit={async (guess) => {
                                            const result =
                                                await match.submitGuess(guess)
                                            return result
                                                ? { correct: result.correct }
                                                : undefined
                                        }}
                                        disabled={match.phase !== 'playing'}
                                        done={round.my_done}
                                        correct={round.correct_players.includes(
                                            selfId
                                        )}
                                        correctAnswer={
                                            round.my_guesses[
                                                round.my_guesses.length - 1
                                            ] ?? ''
                                        }
                                        roundNo={round.round_no}
                                    />
                                ) : null}
                            </>
                        )}
                    </div>
                    {showFound && !fromParty ? (
                        <DuelFoundModal
                            opponent={opponentLabel(
                                state.players,
                                state.my_team
                            )}
                            secondsUntilStart={match.secondsUntilStart}
                        />
                    ) : null}
                    {match.error ? (
                        <p className='text-center text-sm text-red-500'>
                            {match.error}
                        </p>
                    ) : null}
                    {confirmLeave ? (
                        <LeaveConfirm
                            onStay={() => setConfirmLeave(false)}
                            onForfeit={() => {
                                setConfirmLeave(false)
                                void match.forfeit()
                            }}
                        />
                    ) : null}
                </main>
            )}
            {partyReadyScreen}
            {showPartyReady && confirmLeave ? (
                <LeaveConfirm
                    onStay={() => setConfirmLeave(false)}
                    onForfeit={() => {
                        setConfirmLeave(false)
                        void match.forfeit()
                    }}
                />
            ) : null}
        </>
    )
}

const primaryButton =
    'cursor-pointer rounded-full bg-pink-500 px-5 py-1.5 font-semibold text-white transition-colors hover:bg-pink-600'
const secondaryButton =
    'cursor-pointer rounded-full border-2 border-pink-500 px-5 py-1.5 font-semibold text-pink-600 transition-colors hover:bg-pink-500/10 dark:text-pink-400'

function LeaveConfirm({
    onStay,
    onForfeit,
}: {
    onStay: () => void
    onForfeit: () => void
}) {
    return (
        <div className='fixed inset-0 z-[700] flex items-center justify-center bg-black/50 p-4'>
            <div className='w-full max-w-xs rounded-md bg-white p-4 text-center dark:bg-zinc-900'>
                <p className='font-medium'>Leave this duel?</p>
                <p className='mt-1 text-sm text-zinc-500'>
                    If your whole team leaves, the other team wins.
                </p>
                <div className='mt-4 flex justify-center gap-2'>
                    <button
                        type='button'
                        onClick={onStay}
                        className={secondaryButton}
                    >
                        Stay
                    </button>
                    <button
                        type='button'
                        onClick={onForfeit}
                        className={primaryButton}
                    >
                        Forfeit
                    </button>
                </div>
            </div>
        </div>
    )
}
