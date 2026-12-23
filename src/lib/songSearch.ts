export interface SongCatalogItem {
    id: number
    title: string
    artist_name: string
    search_terms: string
}

export function normalizeSongText(value: string): string {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .normalize('NFC')
        .replace(/[^a-z0-9\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g, '')
}

interface IndexedSong {
    item: SongCatalogItem
    title: string
    artist: string
    terms: string
    combined: string
}

const indexCache = new WeakMap<SongCatalogItem[], IndexedSong[]>()

function getIndex(catalog: SongCatalogItem[]): IndexedSong[] {
    const cached = indexCache.get(catalog)
    if (cached) return cached
    const built = catalog.map((item) => {
        const title = normalizeSongText(item.title)
        const artist = normalizeSongText(item.artist_name)
        const terms = normalizeSongText(item.search_terms ?? '')
        return {
            item,
            title,
            artist,
            terms,
            combined: `${title}${artist}${terms}`,
        }
    })
    indexCache.set(catalog, built)
    return built
}

export function searchSongCatalog(
    catalog: SongCatalogItem[],
    query: string,
    excludedIds?: ReadonlySet<number>,
    limit = 8
): SongCatalogItem[] {
    const needle = normalizeSongText(query)
    if (!needle) return []

    const indexed = getIndex(catalog)
    const tier1: SongCatalogItem[] = [] // title starts with needle
    const tier2: SongCatalogItem[] = [] // title contains needle
    const tier3: SongCatalogItem[] = [] // artist or search_terms matches

    for (const entry of indexed) {
        if (excludedIds?.has(entry.item.id)) continue
        if (entry.title.startsWith(needle)) {
            tier1.push(entry.item)
        } else if (entry.title.includes(needle)) {
            tier2.push(entry.item)
        } else if (
            entry.artist.includes(needle) ||
            entry.terms.includes(needle) ||
            entry.combined.includes(needle)
        ) {
            tier3.push(entry.item)
        }
    }

    const out: SongCatalogItem[] = []
    for (const bucket of [tier1, tier2, tier3]) {
        for (const item of bucket) {
            out.push(item)
            if (out.length >= limit) return out
        }
    }
    return out
}
