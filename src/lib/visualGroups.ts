import { supabase } from '@/lib/supabase'

export interface VisualGroup {
    name: string
    idolCount: number
    category: string
}

export async function getVisualGroups(): Promise<VisualGroup[]> {
    const { data, error } = await supabase.rpc('get_visual_groups')
    if (error) throw error
    if (!Array.isArray(data)) return []
    return data.flatMap((row) => {
        if (!row || typeof row !== 'object') return []
        const record = row as Record<string, unknown>
        if (typeof record.name !== 'string' || record.name.trim() === '') return []
        const count = typeof record.idol_count === 'number' ? record.idol_count : Number(record.idol_count)
        return [
            {
                name: record.name,
                idolCount: Number.isFinite(count) ? count : 0,
                category: typeof record.group_category === 'string' ? record.group_category : '',
            },
        ]
    })
}
