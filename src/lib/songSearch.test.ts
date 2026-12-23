import test from 'node:test'
import assert from 'node:assert/strict'
import {
    normalizeSongText,
    searchSongCatalog,
    type SongCatalogItem,
} from './songSearch.ts'

const SAMPLE: SongCatalogItem[] = [
    { id: 1, title: 'Super Shy', artist_name: 'NewJeans', search_terms: '슈퍼 샤이' },
    { id: 2, title: 'Supernova', artist_name: 'aespa', search_terms: '슈퍼노바' },
    { id: 3, title: 'My Super Song', artist_name: 'TWICE', search_terms: '' },
    { id: 4, title: 'Rose', artist_name: 'D.O.', search_terms: '디오 로즈' },
    { id: 5, title: 'Queencard', artist_name: '(G)I-DLE', search_terms: '퀸카' },
    { id: 6, title: 'Love Dive', artist_name: 'IVE', search_terms: '러브 다이브' },
    { id: 7, title: 'Hype Boy', artist_name: 'NewJeans', search_terms: '하입보이' },
    { id: 8, title: 'Ditto', artist_name: 'NewJeans', search_terms: '디토' },
    { id: 9, title: 'OMG', artist_name: 'NewJeans', search_terms: '' },
    { id: 10, title: 'Attention', artist_name: 'NewJeans', search_terms: '' },
    { id: 11, title: 'ETA', artist_name: 'NewJeans', search_terms: '' },
    { id: 12, title: 'Cool With You', artist_name: 'NewJeans', search_terms: '' },
    { id: 13, title: 'Bubble Gum', artist_name: 'NewJeans', search_terms: '' },
    { id: 14, title: 'How Sweet', artist_name: 'NewJeans', search_terms: '' },
    { id: 15, title: 'Déjà Vu', artist_name: 'Dreamcatcher', search_terms: '데자부' },
]

test('normalizeSongText strips diacritics, spaces, and punctuation while keeping Hangul', () => {
    assert.equal(normalizeSongText('D.O.'), 'do')
    assert.equal(normalizeSongText('Déjà Vu'), 'dejavu')
    assert.equal(normalizeSongText('(G)I-DLE'), 'gidle')
    assert.equal(normalizeSongText('슈퍼 샤이!'), '슈퍼샤이')
})

test('searchSongCatalog ranks title starts-with ahead of title contains ahead of artist', () => {
    const results = searchSongCatalog(SAMPLE, 'super')
    assert.deepEqual(
        results.map((r) => r.id),
        [1, 2, 3]
    )
})

test('searchSongCatalog matches punctuation-stripped artist and diacritics', () => {
    assert.deepEqual(
        searchSongCatalog(SAMPLE, 'do').map((r) => r.id),
        [4]
    )
    assert.deepEqual(
        searchSongCatalog(SAMPLE, 'deja vu').map((r) => r.id),
        [15]
    )
    assert.deepEqual(
        searchSongCatalog(SAMPLE, 'gidle').map((r) => r.id),
        [5]
    )
})

test('searchSongCatalog matches Hangul search_terms', () => {
    assert.deepEqual(
        searchSongCatalog(SAMPLE, '퀸카').map((r) => r.id),
        [5]
    )
    assert.deepEqual(
        searchSongCatalog(SAMPLE, '러브다이브').map((r) => r.id),
        [6]
    )
})

test('searchSongCatalog respects excludedIds and caps results at 8', () => {
    const allNewJeans = searchSongCatalog(SAMPLE, 'newjeans')
    assert.equal(allNewJeans.length, 8)
    const excluded = new Set([1, 7])
    const filtered = searchSongCatalog(SAMPLE, 'newjeans', excluded)
    assert.equal(filtered.length, 7)
    assert.ok(!filtered.some((r) => r.id === 1 || r.id === 7))
})
