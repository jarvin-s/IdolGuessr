'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import ClassicIcon from '@/components/icons/ClassicIcon'
import EncoreIcon from '@/components/icons/EncoreIcon'
import FireIcon from '@/components/icons/FireIcon'
import HangulIcon from '@/components/icons/HangulIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import ModeCard from '@/components/profile/ModeCard'
import type { StatItem } from '@/components/profile/StatGrid'
import RankBadge from '@/components/ranked/RankBadge'
import BetaTag from '@/components/ui/BetaTag'
import type { StreakRow } from '@/lib/player'
import {
    averageGuesses,
    countOrDash,
    distributionAverage,
    findProfileStreak,
    fractionWinRate,
    winRate,
} from '@/lib/profileStats'
import { formatWinRate, placementLabel } from '@/lib/ranked/format'
import type { RankedStats } from '@/lib/ranked/types'
import {
    DIFFICULTIES,
    DIFFICULTY_LABELS,
    IMAGE_MODE_LABELS,
    isImageMode,
    isInfiniteDifficulty,
    type ImageMode,
    type InfiniteDifficulty,
} from '@/utils/difficulty'

const LOADING = '…'

const VISUAL_MODES: DropdownOption<'daily' | 'infinite'>[] = [
    { value: 'daily', label: 'Daily' },
    { value: 'infinite', label: 'Infinite' },
]

const CLASSIC_MODES: DropdownOption<'daily' | 'infinite'>[] = [
    { value: 'daily', label: 'Daily' },
    { value: 'infinite', label: 'Infinite' },
]

const DUEL_BOARDS: DropdownOption<'unranked' | 'ranked'>[] = [
    { value: 'unranked', label: 'Unranked' },
    { value: 'ranked', label: 'Ranked' },
]

const DIFFICULTY_OPTIONS: DropdownOption<InfiniteDifficulty>[] =
    DIFFICULTIES.map((value) => ({
        value,
        label: DIFFICULTY_LABELS[value],
    }))

const IMAGE_OPTIONS: DropdownOption<ImageMode>[] = (
    Object.keys(IMAGE_MODE_LABELS) as ImageMode[]
).map((value) => ({
    value,
    label: IMAGE_MODE_LABELS[value],
}))

export type ProfileDuelStats = {
    wins: number
    losses: number
    matches: number
    win_rate: number
}

export type ProfilePartyStats = {
    wins: number
    losses: number
    games: number
    win_rate: number
}

export type ProfileLoad<T> =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; data: T | null }

function CurrentStreakLabel() {
    return (
        <span className='inline-flex items-center justify-center gap-1'>
            <FireIcon size={12} />
            Current streak
        </span>
    )
}

function ImportedNote({ value }: { value: number }) {
    return (
        <p className='mt-3 min-h-4 text-center text-xs text-gray-500 dark:text-zinc-400'>
            {value > 0 ? `Imported best ${value}` : '\u00a0'}
        </p>
    )
}

function GuessDistribution({
    distribution,
}: {
    distribution: Record<string, number> | null | undefined
}) {
    return (
        <div>
            <p className='text-xs font-medium text-gray-500 dark:text-zinc-400'>
                Guesses
            </p>
            <ul className='mt-2 grid grid-cols-6 gap-2 text-center text-sm'>
                {[1, 2, 3, 4, 5, 6].map((count) => (
                    <li
                        key={count}
                        className='rounded bg-gray-100 py-2 dark:bg-zinc-800'
                    >
                        <div className='font-bold tabular-nums'>
                            {distribution?.[String(count)] ?? 0}
                        </div>
                        <div className='text-xs text-gray-500 dark:text-zinc-400'>
                            {count}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    )
}

function stat(id: string, value: string, label: ReactNode): StatItem {
    return { id, value, label }
}

function streakStats(
    row: StreakRow | null,
    fields: Array<'current' | 'best'>
): StatItem[] {
    return fields.map((field) =>
        field === 'current'
            ? stat(
                  'current',
                  String(row?.current_streak ?? 0),
                  <CurrentStreakLabel />
              )
            : stat('best', String(row?.max_streak ?? 0), 'Best streak')
    )
}

function RankedBox({ ranked }: { ranked: RankedStats | null }) {
    const rating = ranked?.rating ?? null
    const gamesPlayed = ranked?.games_played ?? 0
    const record = `${ranked?.wins ?? 0}–${ranked?.losses ?? 0}`

    return (
        <div className='flex items-center gap-3 rounded-lg bg-gray-100 p-3 dark:bg-zinc-950/60'>
            <div className='shrink-0'>
                {rating != null ? (
                    <RankBadge rating={rating} size='lg' />
                ) : (
                    <BetaTag />
                )}
            </div>
            <div className='min-w-0 flex-1 text-right'>
                <p className='flex items-center justify-end gap-2 truncate text-lg font-bold tabular-nums'>
                    <span className='truncate'>
                        {rating != null ? rating : placementLabel(gamesPlayed)}
                    </span>
                    {rating != null ? <BetaTag /> : null}
                </p>
                <p className='mt-0.5 text-xs font-medium text-gray-600 tabular-nums dark:text-zinc-300'>
                    {record}
                </p>
            </div>
        </div>
    )
}

export function ProfileCardSkeleton() {
    return (
        <div className='h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-50 dark:border-zinc-700 dark:bg-zinc-900/60' />
    )
}

export default function ProfileStatsBoard({
    streaks,
    ranked,
    duel,
    party,
    defaultDifficulty = 'normal',
    defaultImageMode = 'pixelated',
}: {
    streaks: StreakRow[]
    ranked: RankedStats | null
    duel: ProfileLoad<ProfileDuelStats>
    party: ProfileLoad<ProfilePartyStats>
    defaultDifficulty?: InfiniteDifficulty
    defaultImageMode?: ImageMode
}) {
    const [visualMode, setVisualMode] = useState<'daily' | 'infinite'>('daily')
    const [difficulty, setDifficulty] =
        useState<InfiniteDifficulty>(defaultDifficulty)
    const [imageMode, setImageMode] = useState<ImageMode>(defaultImageMode)
    const [encoreMode, setEncoreMode] = useState<'daily' | 'infinite'>('daily')
    const [classicMode, setClassicMode] = useState<'daily' | 'infinite'>(
        'daily'
    )
    const [board, setBoard] = useState<'unranked' | 'ranked'>('unranked')

    useEffect(() => {
        if (isInfiniteDifficulty(defaultDifficulty)) {
            setDifficulty(defaultDifficulty)
        }
        if (isImageMode(defaultImageMode)) setImageMode(defaultImageMode)
    }, [defaultDifficulty, defaultImageMode])

    const daily = findProfileStreak(streaks, 'daily')
    const infinite = findProfileStreak(
        streaks,
        'infinite',
        difficulty,
        imageMode
    )
    const classic = findProfileStreak(streaks, 'classic', classicMode)
    const song = findProfileStreak(streaks, 'encore', encoreMode)
    const hangul = findProfileStreak(streaks, 'hangul')
    const visualRow = visualMode === 'daily' ? daily : infinite
    const duelMe = duel.status === 'ready' ? duel.data : null
    const duelMatches = duelMe?.matches ?? 0
    const partyStats = party.status === 'ready' ? party.data : null
    const partyGames = partyStats?.games ?? 0
    const rankedGames = ranked?.games_played ?? 0

    return (
        <div className='mt-6 space-y-3'>
            <ModeCard
                title='Visual'
                icon={<MaskIcon src='/icons/image.svg' size={28} />}
                controls={
                    <>
                        <Dropdown
                            size='sm'
                            hideLabel
                            label='Mode'
                            options={VISUAL_MODES}
                            value={visualMode}
                            onChange={setVisualMode}
                        />
                        {visualMode === 'infinite' ? (
                            <>
                                <Dropdown
                                    size='sm'
                                    hideLabel
                                    label='Difficulty'
                                    options={DIFFICULTY_OPTIONS}
                                    value={difficulty}
                                    onChange={setDifficulty}
                                />
                                <Dropdown
                                    size='sm'
                                    hideLabel
                                    label='Image'
                                    options={IMAGE_OPTIONS}
                                    value={imageMode}
                                    onChange={setImageMode}
                                />
                            </>
                        ) : null}
                    </>
                }
                stats={
                    visualMode === 'daily'
                        ? [
                              stat(
                                  'games',
                                  String(daily?.total_games ?? 0),
                                  'Games'
                              ),
                              stat(
                                  'rate',
                                  winRate(
                                      daily?.total_wins ?? 0,
                                      daily?.total_games ?? 0
                                  ),
                                  'Win rate'
                              ),
                              stat(
                                  'avg',
                                  distributionAverage(
                                      daily?.guess_distribution
                                  ),
                                  'Avg. guesses'
                              ),
                          ]
                        : [
                              stat(
                                  'rounds',
                                  String(infinite?.total_games ?? 0),
                                  'Rounds'
                              ),
                              stat(
                                  'rate',
                                  winRate(
                                      infinite?.total_wins ?? 0,
                                      infinite?.total_games ?? 0
                                  ),
                                  'Win rate'
                              ),
                              stat(
                                  'best',
                                  String(infinite?.max_streak ?? 0),
                                  'Best streak'
                              ),
                          ]
                }
                streaks={streakStats(
                    visualRow,
                    visualMode === 'daily' ? ['current', 'best'] : ['current']
                )}
                note={
                    <ImportedNote
                        value={visualRow?.imported_max_streak ?? 0}
                    />
                }
                status={
                    (visualRow?.total_games ?? 0) > 0 ? null : 'No games yet'
                }
                footer={
                    visualMode === 'daily' ? (
                        <GuessDistribution
                            distribution={daily?.guess_distribution}
                        />
                    ) : null
                }
            />

            <ModeCard
                title='Classic'
                icon={<ClassicIcon size={28} />}
                controls={
                    <Dropdown
                        size='sm'
                        hideLabel
                        label='Mode'
                        options={CLASSIC_MODES}
                        value={classicMode}
                        onChange={setClassicMode}
                    />
                }
                stats={[
                    stat('games', String(classic?.total_games ?? 0), 'Games'),
                    stat(
                        'rate',
                        winRate(
                            classic?.total_wins ?? 0,
                            classic?.total_games ?? 0
                        ),
                        'Win rate'
                    ),
                    stat(
                        'avg',
                        averageGuesses(
                            classic
                                ? {
                                      mode: 'classic',
                                      total_wins: classic.total_wins,
                                      win_guesses: classic.win_guesses,
                                  }
                                : null
                        ),
                        'Avg. guesses'
                    ),
                ]}
                streaks={streakStats(classic, ['current', 'best'])}
                note={
                    <ImportedNote
                        value={classic?.imported_max_streak ?? 0}
                    />
                }
                status={
                    (classic?.total_games ?? 0) > 0 ? null : 'No games yet'
                }
            />

            <ModeCard
                title='Encore'
                icon={<EncoreIcon size={28} />}
                controls={
                    <Dropdown
                        size='sm'
                        hideLabel
                        label='Mode'
                        options={CLASSIC_MODES}
                        value={encoreMode}
                        onChange={setEncoreMode}
                    />
                }
                stats={[
                    stat('games', String(song?.total_games ?? 0), 'Games'),
                    stat(
                        'rate',
                        winRate(song?.total_wins ?? 0, song?.total_games ?? 0),
                        'Win rate'
                    ),
                    stat(
                        'avg',
                        encoreMode === 'daily'
                            ? distributionAverage(
                                  song?.guess_distribution,
                                  5
                              )
                            : averageGuesses(
                                  song
                                      ? {
                                            mode: 'encore',
                                            total_wins: song.total_wins,
                                            win_guesses: song.win_guesses,
                                        }
                                      : null
                              ),
                        'Average clip'
                    ),
                ]}
                streaks={streakStats(song, ['current', 'best'])}
                status={(song?.total_games ?? 0) > 0 ? null : 'No games yet'}
            />

            <ModeCard
                title='Hangul'
                icon={<HangulIcon size={28} />}
                stats={[
                    stat('rounds', String(hangul?.total_games ?? 0), 'Rounds'),
                    stat(
                        'rate',
                        winRate(
                            hangul?.total_wins ?? 0,
                            hangul?.total_games ?? 0
                        ),
                        'Win rate'
                    ),
                    stat(
                        'best',
                        String(hangul?.max_streak ?? 0),
                        'Best streak'
                    ),
                ]}
                streaks={streakStats(hangul, ['current'])}
                note={
                    <ImportedNote
                        value={hangul?.imported_max_streak ?? 0}
                    />
                }
                status={
                    (hangul?.total_games ?? 0) > 0 ? null : 'No games yet'
                }
            />

            <ModeCard
                title='Duels'
                icon={<MaskIcon src='/icons/duel.svg' size={28} />}
                controls={
                    <Dropdown
                        size='sm'
                        hideLabel
                        label='Board'
                        options={DUEL_BOARDS}
                        value={board}
                        onChange={setBoard}
                    />
                }
                stats={
                    board === 'unranked'
                        ? [
                              stat(
                                  'games',
                                  duel.status === 'loading'
                                      ? LOADING
                                      : duel.status === 'error'
                                        ? '–'
                                        : String(duelMatches),
                                  'Games'
                              ),
                              stat(
                                  'wins',
                                  duel.status === 'loading'
                                      ? LOADING
                                      : duel.status === 'error'
                                        ? '–'
                                        : String(duelMe?.wins ?? 0),
                                  'Wins'
                              ),
                              stat(
                                  'rate',
                                  duel.status === 'loading'
                                      ? LOADING
                                      : duel.status === 'error'
                                        ? '–'
                                        : fractionWinRate(
                                              duelMe?.win_rate ?? 0,
                                              duelMatches
                                          ),
                                  'Win rate'
                              ),
                          ]
                        : [
                              stat('games', String(rankedGames), 'Games'),
                              stat(
                                  'wins',
                                  String(ranked?.wins ?? 0),
                                  'Wins'
                              ),
                              stat(
                                  'rate',
                                  formatWinRate(
                                      ranked?.wins ?? 0,
                                      ranked?.losses ?? 0
                                  ),
                                  'Win rate'
                              ),
                          ]
                }
                status={
                    board === 'unranked'
                        ? duel.status === 'error'
                            ? "Couldn't load these stats."
                            : duel.status === 'ready' && duelMatches <= 0
                              ? 'No games yet'
                              : null
                        : rankedGames <= 0
                          ? 'No games yet'
                          : null
                }
                footer={
                    board === 'ranked' ? <RankedBox ranked={ranked} /> : null
                }
            />

            <ModeCard
                title='Party'
                icon={<MaskIcon src='/icons/people.svg' size={28} />}
                stats={[
                    stat(
                        'games',
                        party.status === 'loading'
                            ? LOADING
                            : countOrDash(partyGames, partyGames),
                        'Games'
                    ),
                    stat(
                        'wins',
                        party.status === 'loading'
                            ? LOADING
                            : countOrDash(partyStats?.wins ?? 0, partyGames),
                        'Wins'
                    ),
                    stat(
                        'rate',
                        party.status === 'loading'
                            ? LOADING
                            : fractionWinRate(
                                  partyStats?.win_rate ?? 0,
                                  partyGames
                              ),
                        'Win rate'
                    ),
                ]}
                status={
                    party.status === 'error'
                        ? "Couldn't load these stats."
                        : party.status === 'ready' && partyGames <= 0
                          ? 'No games yet'
                          : undefined
                }
            />
        </div>
    )
}
