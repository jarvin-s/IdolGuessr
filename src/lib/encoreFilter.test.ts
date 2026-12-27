import test from 'node:test'
import assert from 'node:assert/strict'
import { filterEncoreCatalog, type EncoreFilter } from './encoreFilter.ts'
import type { EncoreCatalogItem } from './encoreSearch.ts'

const SAMPLE: EncoreCatalogItem[] = [
    {
        id: 1,
        title: 'Ditto',
        artist_name: 'NewJeans',
        group_name: 'NewJeans',
        search_terms: '',
        gen: 4,
        group_category: 'girl-group',
        popular: true,
    },
    {
        id: 2,
        title: 'Attention',
        artist_name: 'NewJeans',
        group_name: 'NewJeans',
        search_terms: '',
        gen: 4,
        group_category: 'girl-group',
        popular: false,
    },
    {
        id: 3,
        title: 'Dynamite',
        artist_name: 'BTS',
        group_name: 'BTS',
        search_terms: '',
        gen: 3,
        group_category: 'boy-group',
        popular: true,
    },
]

test('filterEncoreCatalog uses all popular songs and ignores other filters', () => {
    const unknownGroup: EncoreCatalogItem = {
        id: 4,
        title: 'Unknown metadata',
        artist_name: 'Soloist',
        group_name: null,
        search_terms: '',
        gen: null,
        group_category: null,
        popular: true,
    }
    const catalog = [...SAMPLE, unknownGroup]
    const filters: EncoreFilter[] = [
        { popularOnly: true },
        { popularOnly: true, group: 'girl-group' },
        { popularOnly: true, group: 'boy-group' },
        { popularOnly: true, gens: [4] },
        { popularOnly: true, groups: ['NewJeans'] },
        {
            popularOnly: true,
            group: 'girl-group',
            gens: [5],
            groups: ['Nonexistent group'],
        },
    ]
    for (const filter of filters) {
        assert.deepEqual(
            filterEncoreCatalog(catalog, filter).map((item) => item.id),
            [1, 3, 4]
        )
    }
})

test('filterEncoreCatalog applies other filters when the popular pool is off', () => {
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, { group: 'girl-group' }).map(
            (item) => item.id
        ),
        [1, 2]
    )
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, { popularOnly: false, gens: [3] }).map(
            (item) => item.id
        ),
        [3]
    )
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, {
            popularOnly: false,
            groups: ['NewJeans'],
            group: 'girl-group',
            gens: [4],
        }).map((item) => item.id),
        [1, 2]
    )
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, {}).map((item) => item.id),
        [1, 2, 3]
    )
})
