import DailyClient from '../daily-client'
import { createClient } from '@supabase/supabase-js'
import {
    supabaseAnonKeyServer,
    supabaseUrlServer,
} from '@/lib/supabase/env.server'

export const revalidate = 300

type Row = Record<string, unknown>

async function loadCurrentDailyCached() {
    const supabase = createClient(
        await supabaseUrlServer(),
        await supabaseAnonKeyServer()
    )
    const { data, error } = await supabase.rpc('get_current_daily')
    if (error || !Array.isArray(data) || !data.length) {
        if (error) console.error('get_current_daily error:', error)
        return null
    }
    const row = { ...(data[0] as Row) }
    if (typeof row.name !== 'string' || row.name.length === 0) row.name = ''
    delete row.alt_name
    delete row.group_name
    return row as {
        id: number
        name: string
        group_type: string
        play_date: string
        img_bucket: string
        end_at: string
        server_now: string
        chosen_by: string | null
        chosen_by_url: string | null
    }
}

export default async function Home() {
    const initialDaily = await loadCurrentDailyCached()
    return <DailyClient initialDaily={initialDaily} />
}
