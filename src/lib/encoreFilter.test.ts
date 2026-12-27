import test from 'node:test'
import assert from 'node:assert/strict'
import { filterEncoreCatalog } from './encoreFilter.ts'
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

test('filterEncoreCatalog keeps the popular pool and still applies group filters', () => {
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, { popularOnly: true }).map((item) => item.id),
        [1, 3]
    )
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, {
            popularOnly: true,
            group: 'girl-group',
        }).map((item) => item.id),
        [1]
    )
    assert.deepEqual(
        filterEncoreCatalog(SAMPLE, { group: 'girl-group' }).map((item) => item.id),
        [1, 2]
    )
})
