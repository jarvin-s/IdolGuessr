export interface EncorePopularChartItem {
    rank: number
    id: number
    title: string
    artist_name: string
    group_name: string | null
    artwork_url: string | null
}

function normalizeChartText(value: string): string {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .normalize('NFC')
        .replace(/[^a-z0-9\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g, '')
}

export function encorePopularArtistLabel(item: EncorePopularChartItem): string {
    const group = item.group_name?.trim()
    if (
        group &&
        normalizeChartText(group) !== normalizeChartText(item.artist_name)
    ) {
        return `${item.artist_name} · ${group}`
    }
    return item.artist_name
}

export function filterEncorePopularChart(
    items: EncorePopularChartItem[],
    query: string
): EncorePopularChartItem[] {
    const needle = normalizeChartText(query)
    if (!needle) return items
    return items.filter((item) => {
        const haystack = normalizeChartText(
            `${item.title} ${item.artist_name} ${item.group_name ?? ''}`
        )
        return haystack.includes(needle)
    })
}
