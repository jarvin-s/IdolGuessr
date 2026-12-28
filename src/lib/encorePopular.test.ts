import test from 'node:test'
import assert from 'node:assert/strict'
import {
    encorePopularArtistLabel,
    filterEncorePopularChart,
    type EncorePopularChartItem,
} from './encorePopularChart.ts'

const SAMPLE: EncorePopularChartItem[] = [
    {
        rank: 1,
        id: 10,
        title: 'Love Options',
        artist_name: 'BESTie',
        group_name: 'BESTie',
        artwork_url: null,
    },
    {
        rank: 8,
        id: 11,
        title: 'APT.',
        artist_name: 'ROSÉ & Bruno Mars',
        group_name: 'Rose (BLACKPINK)',
        artwork_url: null,
    },
    {
        rank: 27,
        id: 12,
        title: 'Ditto',
        artist_name: 'NewJeans',
        group_name: 'NewJeans',
        artwork_url: null,
    },
]

test('filterEncorePopularChart keeps ranked order and matches title or artist', () => {
    assert.deepEqual(
        filterEncorePopularChart(SAMPLE, '').map((item) => item.rank),
        [1, 8, 27]
    )
    assert.deepEqual(
        filterEncorePopularChart(SAMPLE, 'ditto').map((item) => item.id),
        [12]
    )
    assert.deepEqual(
        filterEncorePopularChart(SAMPLE, 'rose').map((item) => item.id),
        [11]
    )
    assert.deepEqual(
        filterEncorePopularChart(SAMPLE, 'blackpink').map((item) => item.id),
        [11]
    )
})

test('encorePopularArtistLabel adds the group when it differs from the artist', () => {
    assert.equal(encorePopularArtistLabel(SAMPLE[0]), 'BESTie')
    assert.equal(
        encorePopularArtistLabel({
            ...SAMPLE[0],
            artist_name: 'CORTIS',
            group_name: 'Cortis',
        }),
        'CORTIS'
    )
    assert.equal(
        encorePopularArtistLabel(SAMPLE[1]),
        'ROSÉ & Bruno Mars · Rose (BLACKPINK)'
    )
})
