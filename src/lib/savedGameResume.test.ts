import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    encoreResumeAvailable,
    parseGroupFilter,
    parseNameList,
    pickVisualResumeSlot,
    visualGameUnfinished,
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
