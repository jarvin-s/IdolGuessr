import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const here = dirname(fileURLToPath(import.meta.url))
const PROD_PROJECT_REF = 'elbiqmbschvswaahfxib'
const LOOKUP_CHUNK = 140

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

function required(name, fallback) {
    const value = (process.env[name] ?? (fallback ? process.env[fallback] : undefined))?.trim()
    if (!value) throw new Error(`${name} is not set`)
    return value
}

function upgradeArtwork(url) {
    if (!url) return null
    return String(url).replace(/\/\d+x\d+bb\./, '/600x600bb.')
}

async function sleep(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms))
}

async function lookupTracks(ids) {
    const map = new Map()
    for (let i = 0; i < ids.length; i += LOOKUP_CHUNK) {
        const chunk = ids.slice(i, i + LOOKUP_CHUNK)
        const url = `https://itunes.apple.com/lookup?id=${chunk.join(',')}&entity=song`
        let res
        for (let attempt = 0; attempt < 4; attempt += 1) {
            res = await fetch(url)
            if (res.ok) break
            if (res.status === 403 || res.status === 429 || res.status >= 500) {
                await sleep(2500 * (attempt + 1))
                continue
            }
            break
        }
        if (!res || !res.ok) {
            throw new Error(`iTunes lookup failed: HTTP ${res?.status ?? 'ERR'}`)
        }
        const data = await res.json()
        for (const item of data.results ?? []) {
            if (item.trackId) {
                map.set(Number(item.trackId), item)
            }
        }
        if (i + LOOKUP_CHUNK < ids.length) await sleep(3200)
    }
    return map
}

function collectJsonFiles(inputs) {
    const files = []
    for (const input of inputs) {
        const full = resolve(input)
        const st = statSync(full)
        if (st.isDirectory()) {
            for (const entry of readdirSync(full)) {
                if (entry.endsWith('.json')) files.push(join(full, entry))
            }
        } else if (full.endsWith('.json')) {
            files.push(full)
        }
    }
    return files
}

async function main() {
    loadEnvFile(resolve(here, '../../.env.local'))
    loadEnvFile(resolve(here, '../../.env'))

    const args = process.argv.slice(2)
    let inUnshuffled = false
    let allowProduction = false
    let refreshMissing = false
    const inputs = []

    for (const arg of args) {
        if (arg === '--in-unshuffled') inUnshuffled = true
        else if (arg === '--allow-production') allowProduction = true
        else if (arg === '--refresh-missing') refreshMissing = true
        else if (!arg.startsWith('--')) inputs.push(arg)
    }

    const supabaseUrl = required('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL')
    const serviceRoleKey = required('SUPABASE_SERVICE_ROLE_KEY')

    if (supabaseUrl.includes(PROD_PROJECT_REF) && !allowProduction) {
        throw new Error(
            'Refusing to write to production Supabase without --allow-production'
        )
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
    })

    if (refreshMissing) {
        const { data: rows, error } = await supabase
            .from('music_tracks')
            .select('id, itunes_track_id')
            .is('preview_url', null)
        if (error) throw error
        const ids = (rows ?? []).map((r) => Number(r.itunes_track_id))
        console.log(`Refreshing ${ids.length} tracks with missing preview_url...`)
        const found = await lookupTracks(ids)
        let updated = 0
        let missing = 0
        for (const row of rows ?? []) {
            const item = found.get(Number(row.itunes_track_id))
            if (!item?.previewUrl) {
                await supabase
                    .from('music_tracks')
                    .update({
                        playable: false,
                        preview_checked_at: new Date().toISOString(),
                    })
                    .eq('id', row.id)
                missing += 1
                continue
            }
            const releaseYear = item.releaseDate
                ? Number.parseInt(String(item.releaseDate).slice(0, 4), 10) || null
                : null
            await supabase
                .from('music_tracks')
                .update({
                    preview_url: String(item.previewUrl),
                    artwork_url: upgradeArtwork(item.artworkUrl100 ?? item.artworkUrl60),
                    track_view_url: item.trackViewUrl ? String(item.trackViewUrl) : null,
                    preview_ms: 30000,
                    release_year: releaseYear,
                    playable: true,
                    preview_checked_at: new Date().toISOString(),
                })
                .eq('id', row.id)
            updated += 1
        }
        console.log(`Refreshed: ${updated} playable, ${missing} unavailable.`)
        return
    }

    if (inputs.length === 0) {
        console.error(
            'Usage: node scripts/music/import.mjs [--in-unshuffled] [--refresh-missing] <review-file-or-dir...>'
        )
        process.exit(1)
    }

    const files = collectJsonFiles(inputs)
    const pending = []
    for (const file of files) {
        const doc = JSON.parse(readFileSync(file, 'utf8'))
        const groupName = doc.group_name ?? null
        for (const track of doc.tracks ?? []) {
            if (!track.itunes_track_id) continue
            pending.push({
                group_name: groupName,
                itunes_track_id: Number(track.itunes_track_id),
                title: String(track.title ?? '').trim(),
                artist_name: String(track.artist_name ?? '').trim(),
                clip_start_ms: Math.max(
                    0,
                    Math.min(15000, Number(track.clip_start_ms ?? 0) || 0)
                ),
                search_terms: String(track.search_terms ?? '').trim(),
                release_year: track.release_year ?? null,
            })
        }
    }

    if (pending.length === 0) {
        console.log('No tracks to import.')
        return
    }

    const uniqueIds = [...new Set(pending.map((t) => t.itunes_track_id))]
    console.log(`Looking up ${uniqueIds.length} iTunes track IDs...`)
    const found = await lookupTracks(uniqueIds)

    const now = new Date().toISOString()
    const rows = []
    let skipped = 0
    for (const track of pending) {
        const item = found.get(track.itunes_track_id)
        if (!item?.previewUrl) {
            skipped += 1
            continue
        }
        const releaseYear =
            track.release_year ??
            (item.releaseDate
                ? Number.parseInt(String(item.releaseDate).slice(0, 4), 10) || null
                : null)
        rows.push({
            itunes_track_id: track.itunes_track_id,
            title: track.title || String(item.trackName).trim(),
            artist_name: track.artist_name || String(item.artistName).trim(),
            group_name: track.group_name,
            search_terms: track.search_terms,
            preview_url: String(item.previewUrl),
            artwork_url: upgradeArtwork(item.artworkUrl100 ?? item.artworkUrl60),
            track_view_url: item.trackViewUrl ? String(item.trackViewUrl) : null,
            preview_ms: 30000,
            clip_start_ms: track.clip_start_ms,
            release_year: releaseYear,
            in_unshuffled: inUnshuffled,
            in_encore: true,
            playable: true,
            preview_checked_at: now,
        })
    }

    let upserted = 0
    for (let i = 0; i < rows.length; i += 100) {
        const batch = rows.slice(i, i + 100)
        const { error } = await supabase
            .from('music_tracks')
            .upsert(batch, { onConflict: 'itunes_track_id' })
        if (error) throw error
        upserted += batch.length
    }

    console.log(`Imported ${upserted} tracks (skipped ${skipped} without preview).`)
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
