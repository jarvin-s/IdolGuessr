import { supabase } from '@/lib/supabase'
import type { EncorePopularChartItem } from '@/lib/encorePopularChart'

export type { EncorePopularChartItem }

async function ensureAuthenticated(): Promise<void> {
    const {
        data: { session },
    } = await supabase.auth.getSession()
    if (session) return
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
}

export async function getEncorePopularChart(): Promise<EncorePopularChartItem[]> {
    await ensureAuthenticated()
    const { data, error } = await supabase.rpc('get_encore_popular_chart')
    if (error) throw error
    const rows = Array.isArray(data) ? data : []
    return rows
        .map((row) => {
            const item = row as Partial<EncorePopularChartItem>
            return {
                rank: Number(item.rank),
                id: Number(item.id),
                title: String(item.title ?? ''),
                artist_name: String(item.artist_name ?? ''),
                group_name: item.group_name ? String(item.group_name) : null,
                artwork_url: item.artwork_url ? String(item.artwork_url) : null,
            }
        })
        .filter(
            (item) =>
                Number.isInteger(item.rank) &&
                item.rank >= 1 &&
                item.rank <= 100 &&
                Number.isFinite(item.id) &&
                item.title.length > 0
        )
        .sort((left, right) => left.rank - right.rank)
}
