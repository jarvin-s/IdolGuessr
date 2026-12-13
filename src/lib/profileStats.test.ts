import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    averageGuesses,
    distributionAverage,
    formatJoinedDate,
    fractionWinRate,
    rowTitle,
    winRate,
} from './profileStats.ts'

describe('winRate', () => {
    it('returns a dash when there are no games', () => {
        assert.equal(winRate(0, 0), '–')
        assert.equal(winRate(3, 0), '–')
    })

    it('rounds the percentage of wins', () => {
        assert.equal(winRate(1, 2), '50%')
        assert.equal(winRate(1, 3), '33%')
    })
})

describe('distributionAverage', () => {
    it('uses the weighted mean of won games', () => {
        assert.equal(
            distributionAverage({
                '1': 1,
                '2': 0,
                '3': 1,
                '4': 0,
                '5': 0,
                '6': 2,
            }),
            '4.0'
        )
    })

    it('returns a dash when there are no wins', () => {
        assert.equal(distributionAverage({}), '–')
        assert.equal(distributionAverage(null), '–')
        assert.equal(distributionAverage({ '1': 0, '2': 0 }), '–')
    })
})

describe('averageGuesses', () => {
    it('divides classic win guesses by wins', () => {
        assert.equal(
            averageGuesses({ mode: 'classic', total_wins: 4, win_guesses: 10 }),
            '2.5'
        )
    })

    it('returns a dash when win guesses are zero', () => {
        assert.equal(
            averageGuesses({ mode: 'classic', total_wins: 2, win_guesses: 0 }),
            '–'
        )
    })
})

describe('fractionWinRate', () => {
    it('reads a 0–1 rate and dashes without games', () => {
        assert.equal(fractionWinRate(0.5, 4), '50%')
        assert.equal(fractionWinRate(1, 0), '–')
    })
})

describe('rowTitle', () => {
    it('names classic and infinite visual rows', () => {
        assert.equal(
            rowTitle({ mode: 'classic', difficulty: 'daily', image_mode: '' }),
            'Daily'
        )
        assert.equal(
            rowTitle({
                mode: 'infinite',
                difficulty: 'hard',
                image_mode: 'zoom',
            }),
            'Hard · Zoomed'
        )
    })
})

describe('formatJoinedDate', () => {
    it('formats a valid timestamp in Amsterdam and hides invalid ones', () => {
        assert.equal(
            formatJoinedDate('2026-12-12T12:00:00.000Z'),
            '12 December 2026'
        )
        assert.equal(formatJoinedDate('not-a-date'), null)
        assert.equal(formatJoinedDate(null), null)
    })
})
