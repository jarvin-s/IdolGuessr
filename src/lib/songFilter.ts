import type { SongCatalogItem } from './songSearch.ts'

type SongGroupType = 'boy-group' | 'girl-group' | 'both'

const ALL_GENS = [2, 3, 4, 5]

export interface SongFilterGroup {
    name: string
    count?: number
    gen?: number | null
    category?: string | null
}

export interface SongFilter {
    groups?: string[]
    group?: SongGroupType
    gens?: number[] | null
}

function isActiveGenFilter(gens?: number[] | null): boolean {
    if (!gens || gens.length === 0) return false
    const selected = new Set(gens)
    return ALL_GENS.some((gen) => !selected.has(gen))
}

export function songCatalogGroupName(item: {
    group_name?: string | null
    artist_name: string
}): string {
    const group = item.group_name?.trim()
    return group || item.artist_name
}

export function songGroupMatchesFilter(
    group: {
        name: string
        gen?: number | null
        category?: string | null
    },
    filter: SongFilter
): boolean {
    const names = filter.groups ?? []
    if (names.length > 0 && !names.includes(group.name)) return false

    const groupType = filter.group ?? 'both'
    const gens = filter.gens ?? null
    const genActive = isActiveGenFilter(gens)
    if (groupType === 'both' && !genActive) return true

    if (groupType !== 'both' && group.category !== groupType) return false
    if (genActive && (group.gen == null || !gens?.includes(group.gen))) {
        return false
    }
    return true
}

export function filterSongGroups<T extends SongFilterGroup>(
    groups: T[],
    filter: SongFilter
): T[] {
    return groups.filter((group) => songGroupMatchesFilter(group, filter))
}

export function filterSongCatalog(
    catalog: SongCatalogItem[],
    filter: SongFilter
): SongCatalogItem[] {
    return catalog.filter((item) =>
        songGroupMatchesFilter(
            {
                name: songCatalogGroupName(item),
                gen: item.gen ?? null,
                category: item.group_category ?? null,
            },
            filter
        )
    )
}

export function isSongFilterActive(filter: SongFilter): boolean {
    return (
        (filter.groups?.length ?? 0) > 0 ||
        (filter.group != null && filter.group !== 'both') ||
        isActiveGenFilter(filter.gens)
    )
}

export function resolveSongFilterGroups(
    groups: SongFilterGroup[],
    filter: SongFilter
): string[] {
    const matching = filterSongGroups(groups, {
        group: filter.group,
        gens: filter.gens,
    })
    const selected = filter.groups ?? []
    if (selected.length > 0) {
        const allowed = new Set(matching.map((group) => group.name))
        return selected.filter((name) => allowed.has(name))
    }
    if (!isSongFilterActive({ group: filter.group, gens: filter.gens })) {
        return []
    }
    return matching.map((group) => group.name)
}
