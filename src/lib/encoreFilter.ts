import type { EncoreCatalogItem } from './encoreSearch.ts'

type EncoreGroupType = 'boy-group' | 'girl-group' | 'both'

const ALL_GENS = [2, 3, 4, 5]

export interface EncoreFilterGroup {
    name: string
    count?: number
    gen?: number | null
    category?: string | null
}

export interface EncoreFilter {
    groups?: string[]
    group?: EncoreGroupType
    gens?: number[] | null
    popularOnly?: boolean
}

function isActiveGenFilter(gens?: number[] | null): boolean {
    if (!gens || gens.length === 0) return false
    const selected = new Set(gens)
    return ALL_GENS.some((gen) => !selected.has(gen))
}

export function encoreCatalogGroupName(item: {
    group_name?: string | null
    artist_name: string
}): string {
    const group = item.group_name?.trim()
    return group || item.artist_name
}

export function encoreGroupMatchesFilter(
    group: {
        name: string
        gen?: number | null
        category?: string | null
    },
    filter: EncoreFilter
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

export function filterEncoreGroups<T extends EncoreFilterGroup>(
    groups: T[],
    filter: EncoreFilter
): T[] {
    return groups.filter((group) => encoreGroupMatchesFilter(group, filter))
}

export function filterEncoreCatalog(
    catalog: EncoreCatalogItem[],
    filter: EncoreFilter
): EncoreCatalogItem[] {
    if (filter.popularOnly) {
        return catalog.filter((item) => item.popular)
    }
    return catalog.filter((item) => {
        return encoreGroupMatchesFilter(
            {
                name: encoreCatalogGroupName(item),
                gen: item.gen ?? null,
                category: item.group_category ?? null,
            },
            filter
        )
    })
}

export function isEncoreFilterActive(filter: EncoreFilter): boolean {
    return (
        (filter.groups?.length ?? 0) > 0 ||
        (filter.group != null && filter.group !== 'both') ||
        isActiveGenFilter(filter.gens)
    )
}

export function resolveEncoreFilterGroups(
    groups: EncoreFilterGroup[],
    filter: EncoreFilter
): string[] {
    const matching = filterEncoreGroups(groups, {
        group: filter.group,
        gens: filter.gens,
    })
    const selected = filter.groups ?? []
    if (selected.length > 0) {
        const allowed = new Set(matching.map((group) => group.name))
        return selected.filter((name) => allowed.has(name))
    }
    if (!isEncoreFilterActive({ group: filter.group, gens: filter.gens })) {
        return []
    }
    return matching.map((group) => group.name)
}
