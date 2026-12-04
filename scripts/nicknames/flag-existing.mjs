// node --experimental-strip-types scripts/nicknames/flag-existing.mjs
// Needs SUPABASE_SERVICE_ROLE_KEY_TEST in .env.local. Hides nicknames the
// shared matcher flags. It does not change the stored nickname.
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

function loadEnvFile(path) {
    if (!existsSync(path)) return
    for (const line of readFileSync(path, 'utf8').split('\n')) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) continue
        const eq = trimmed.indexOf('=')
        if (eq === -1) continue
        const key = trimmed.slice(0, eq).trim()
        let value = trimmed.slice(eq + 1).trim()
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1)
        }
        if (process.env[key] === undefined) process.env[key] = value
    }
}

function required(name) {
    const value = process.env[name]?.trim()
    if (!value) throw new Error(`${name} is not set`)
    return value
}

loadEnvFile(join(root, '.env.local'))

const useTest = process.env.NEXT_PUBLIC_VERCEL_ENV
    ? process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production'
    : process.env.NODE_ENV !== 'production'
const url = useTest
    ? required('NEXT_PUBLIC_SUPABASE_URL_TEST')
    : required('NEXT_PUBLIC_SUPABASE_URL')
const key = useTest
    ? process.env.SUPABASE_SERVICE_ROLE_KEY_TEST || process.env.SUPABASE_SERVICE_ROLE_KEY
    : process.env.SUPABASE_SERVICE_ROLE_KEY
if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')

const { nicknameBlocked } = await import('../../src/lib/nickname/matcher.ts')
const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
})

const pageSize = 500
let from = 0
let scanned = 0
let flagged = 0

for (;;) {
    const { data, error } = await supabase
        .from('profiles')
        .select('id, nickname')
        .not('nickname', 'is', null)
        .eq('nickname_hidden', false)
        .range(from, from + pageSize - 1)
    if (error) throw error
    const rows = data ?? []
    const ids = rows
        .filter((row) => row.nickname && nicknameBlocked(row.nickname))
        .map((row) => row.id)
    scanned += rows.length
    if (ids.length > 0) {
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ nickname_hidden: true })
            .in('id', ids)
        if (updateError) throw updateError
        flagged += ids.length
    }
    if (rows.length < pageSize) break
    from += pageSize
}

console.log(`Scanned ${scanned} nicknames. Flagged ${flagged}.`)
