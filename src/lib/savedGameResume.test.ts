import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    encoreResumeAvailable,
    parseGroupFilter,
    parseNameList,
    firstAvailableVisualDifficulty,
    listUnfinishedVisualRuns,
    pickVisualResumeSlot,
    visualGameUnfinished,
    visualSlotInProgress,
} from './savedGameResume.ts'

describe('pickVisualResumeSlot', () => {
    it('resumes the most recently updated unfinished slot', () => {
        const slot = pickVisualResumeSlot(
            [
                {
                    mode: 'infinite',
                    difficulty: 'normal',
                    image_mode: 'pixelated',
                    updated_at: '2026-12-30T10:00:00.000Z',
                    idol: { img_bucket: 'a', group_category: 'girl-group', base64_group: 'x' },
                },
                {
                    mode: 'infinite',
                    difficulty: 'hard',
                    image_mode: 'zoom',
                    updated_at: '2026-12-31T10:00:00.000Z',
                    idol: { img_bucket: 'b', group_category: 'boy-group', base64_group: 'y' },
                },
            ],
            'normal',
            'pixelated',
        )
        assert.deepEqual(slot, { difficulty: 'hard', imageMode: 'zoom' })
    })

    it('falls back to the profile slot when nothing can be resumed', () => {
        const slot = pickVisualResumeSlot(
            [
                {
                    mode: 'infinite',
                    difficulty: 'easy',
                    image_mode: 'pixelated',
                    last_outcome: 'lost',
                    updated_at: '2026-12-31T10:00:00.000Z',
                    idol: null,
                },
            ],
            'normal',
            'zoom',
        )
        assert.deepEqual(slot, { difficulty: 'normal', imageMode: 'zoom' })
    })
})

describe('listUnfinishedVisualRuns', () => {
    it('lists Easy and Hard as separate unfinished runs and ignores lost slots', () => {
        const runs = listUnfinishedVisualRuns(
            [
                {
                    mode: 'infinite',
                    difficulty: 'easy',
                    image_mode: 'pixelated',
                    updated_at: '2026-12-30T10:00:00.000Z',
                    guesses: ['incorrect', 'empty'],
                    idol: { img_bucket: 'a', group_category: 'girl-group', base64_group: 'x' },
                },
                {
                    mode: 'infinite',
                    difficulty: 'hard',
                    image_mode: 'zoom',
                    updated_at: '2026-12-31T10:00:00.000Z',
                    guesses: ['incorrect', 'incorrect'],
                    idol: { img_bucket: 'b', group_category: 'boy-group', base64_group: 'y' },
                },
                {
                    mode: 'infinite',
                    difficulty: 'normal',
                    image_mode: 'pixelated',
                    last_outcome: 'lost',
                    updated_at: '2026-12-31T12:00:00.000Z',
                    idol: { img_bucket: 'c', group_category: 'girl-group', base64_group: 'z' },
                },
            ],
            [
                { mode: 'infinite', difficulty: 'easy', image_mode: 'pixelated', current_streak: 7 },
                { mode: 'infinite', difficulty: 'hard', image_mode: 'zoom', current_streak: 3 },
                { mode: 'infinite', difficulty: 'normal', image_mode: 'pixelated', current_streak: 0 },
            ],
        )
        assert.deepEqual(runs, [
            {
                difficulty: 'hard',
                imageMode: 'zoom',
                currentStreak: 3,
                guessesUsed: 2,
                updatedAt: '2026-12-31T10:00:00.000Z',
            },
            {
                difficulty: 'easy',
                imageMode: 'pixelated',
                currentStreak: 7,
                guessesUsed: 1,
                updatedAt: '2026-12-30T10:00:00.000Z',
            },
        ])
    })
})

describe('visualGameUnfinished', () => {
    it('treats a lost round as finished', () => {
        assert.equal(
            visualGameUnfinished({
                mode: 'infinite',
                difficulty: 'normal',
                image_mode: 'pixelated',
                last_outcome: 'lost',
                idol: { img_bucket: 'a' },
            }),
            false,
        )
    })
})

describe('filter parsers', () => {
    it('keeps only real group names and known filters', () => {
        assert.deepEqual(parseNameList(['BTS', '', 1, 'IVE']), ['BTS', 'IVE'])
        assert.equal(parseGroupFilter('girl-group'), 'girl-group')
        assert.equal(parseGroupFilter('mixed'), null)
    })
})

describe('encoreResumeAvailable', () => {
    it('resumes an infinite encore game that still has a status', () => {
        assert.equal(
            encoreResumeAvailable({ mode: 'encore', difficulty: 'infinite', status: 'playing' }),
            true,
        )
        assert.equal(encoreResumeAvailable({ mode: 'encore', difficulty: 'daily', status: 'playing' }), false)
        assert.equal(encoreResumeAvailable(null), false)
    })
})

describe('visualSlotInProgress', () => {
    const runs = [
        {
            difficulty: 'normal' as const,
            imageMode: 'pixelated' as const,
            currentStreak: 2,
            guessesUsed: 0,
            updatedAt: '2026-12-31T10:00:00.000Z',
        },
    ]

    it('locks only the unfinished difficulty and image style', () => {
        assert.equal(visualSlotInProgress(runs, 'normal', 'pixelated'), true)
        assert.equal(visualSlotInProgress(runs, 'normal', 'zoom'), false)
        assert.equal(visualSlotInProgress(runs, 'easy', 'pixelated'), false)
    })

    it('moves off a locked difficulty when starting another run', () => {
        assert.equal(firstAvailableVisualDifficulty(runs, 'pixelated', 'normal'), 'easy')
        assert.equal(firstAvailableVisualDifficulty(runs, 'zoom', 'normal'), 'normal')
    })
})
