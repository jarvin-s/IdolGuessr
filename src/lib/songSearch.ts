export interface SongCatalogItem {
    id: number
    title: string
    artist_name: string
    group_name?: string | null
    search_terms: string
    gen?: number | null
    group_category?: string | null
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
    group: string
    terms: string
    combined: string
}

const indexCache = new WeakMap<SongCatalogItem[], IndexedSong[]>()

function groupKey(item: SongCatalogItem): string {
    const group = normalizeSongText(item.group_name ?? '')
    return group || normalizeSongText(item.artist_name)
}

function groupMatches(group: string, needle: string): boolean {
    if (!group) return false
    return (
        group.startsWith(needle) ||
        (needle.length >= 3 && group.includes(needle))
    )
}

function getIndex(catalog: SongCatalogItem[]): IndexedSong[] {
    const cached = indexCache.get(catalog)
    if (cached) return cached
    const built = catalog.map((item) => {
        const title = normalizeSongText(item.title)
        const artist = normalizeSongText(item.artist_name)
        const group = groupKey(item)
        const terms = normalizeSongText(item.search_terms ?? '')
        return {
            item,
            title,
            artist,
            group,
            terms,
            combined: `${title}${artist}${group}${terms}`,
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
    const matchedGroups = new Set<string>()
    for (const entry of indexed) {
        if (groupMatches(entry.group, needle) || groupMatches(entry.artist, needle)) {
            if (entry.group) matchedGroups.add(entry.group)
            else if (entry.artist) matchedGroups.add(entry.artist)
        }
    }
    const showWholeGroup =
        matchedGroups.size === 1 ||
        (needle.length >= 3 &&
            matchedGroups.size > 1 &&
            matchedGroups.size <= 3)

    const tier1: SongCatalogItem[] = [] // title starts with needle
    const tier2: SongCatalogItem[] = [] // title contains needle
    const tier3: SongCatalogItem[] = [] // artist, group, or search_terms matches

    for (const entry of indexed) {
        if (excludedIds?.has(entry.item.id)) continue
        if (entry.title.startsWith(needle)) {
            tier1.push(entry.item)
        } else if (entry.title.includes(needle)) {
            tier2.push(entry.item)
        } else if (
            entry.artist.includes(needle) ||
            entry.group.includes(needle) ||
            entry.terms.includes(needle) ||
            entry.combined.includes(needle)
        ) {
            tier3.push(entry.item)
        }
    }

    const ranked: SongCatalogItem[] = []
    for (const bucket of [tier1, tier2, tier3]) {
        for (const item of bucket) ranked.push(item)
    }

    if (!showWholeGroup) return ranked.slice(0, limit)

    const members: SongCatalogItem[] = []
    const others: SongCatalogItem[] = []
    for (const item of ranked) {
        const key = groupKey(item) || normalizeSongText(item.artist_name)
        if (matchedGroups.has(key) || matchedGroups.has(normalizeSongText(item.artist_name))) {
            members.push(item)
        } else {
            others.push(item)
        }
    }
    return [...members, ...others.slice(0, limit)]
}
