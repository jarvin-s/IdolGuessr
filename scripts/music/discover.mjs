import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const REVIEW_DIR = join(here, 'review')
const REQUEST_GAP_MS = 3200
const DEFAULT_MAX_TRACKS = 15

const VERSION_PATTERN =
    /\b(inst\.?|instrumental|japanese\s*ver\.?|jpn\.?\s*ver\.?|chinese\s*ver\.?|chn\.?\s*ver\.?|english\s*ver\.?|eng\.?\s*ver\.?|sped\s*up|slowed|reverb|remix|live|acoustic|karaoke|demo|commentary|a\s*cappella|acapella|lo-?fi|orchestra|piano\s*ver\.?|band\s*ver\.?|rock\s*ver\.?|extended|radio\s*edit|clean\s*ver\.?|explicit|nightcore|8d)\b|\(mr\)|\[mr\]|ver\.\s*(jpn|jp|cn|en|kr\s*inst)/i

const ARTIST_ALIASES = new Map([
    ['txt', ['tomorrow x together', 'txt']],
    ['gidle', ['gidle', 'idle', '(g)i-dle', 'i-dle']],
    ['nct', ['nct', 'nct 127', 'nct u']],
    ['alphadriveone', ['alpha drive one', 'ald1']],
    ['girlsday', ["girl's day", 'girls day']],
    ['ioi', ['i.o.i', 'ioi']],
    ['izone', ['iz*one', 'izone']],
    ['fx', ['f(x)', 'fx']],
    ['ukiss', ['u-kiss', 'ukiss']],
    ['wjsn', ['wjsn', 'cosmic girls']],
    ['nflying', ['n.flying', 'nflying']],
    ['team', ['&team']],
    ['allhours', ['all(h)ours', 'allhours']],
    ['classy', ['class:y', 'classy']],
    ['ampersone', ['ampers&one', 'ampersandone']],
])

function norm(value) {
    return String(value ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\uac00-\ud7af]/g, '')
}

function baseTitle(title) {
    return norm(
        String(title ?? '')
            .replace(/\([^)]*\)/g, ' ')
            .replace(/\[[^\]]*\]/g, ' ')
            .replace(/\s*-\s*(feat\.?|ft\.?|single|ep).*$/i, '')
    )
}

function slugify(name) {
    return String(name)
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'group'
}

function artistMatches(groupName, artistName) {
    const g = norm(groupName)
    const a = norm(artistName)
    if (!g || !a) return false
    if (a === g) return true
    const aliases = ARTIST_ALIASES.get(g)
    if (aliases && aliases.some((alias) => norm(alias) === a)) return true
    return false
}

function upgradeArtwork(url) {
    if (!url) return null
    return String(url).replace(/\/\d+x\d+bb\./, '/600x600bb.')
}

async function sleep(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms))
}

async function searchGroup(groupName, maxTracks) {
    const url = new URL('https://itunes.apple.com/search')
    url.searchParams.set('term', groupName)
    url.searchParams.set('entity', 'song')
    url.searchParams.set('attribute', 'artistTerm')
    url.searchParams.set('country', 'US')
    url.searchParams.set('limit', '200')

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
        throw new Error(`iTunes search failed for ${groupName}: HTTP ${res?.status ?? 'ERR'}`)
    }

    const payload = await res.json()
    const results = Array.isArray(payload.results) ? payload.results : []

    const seenTitles = new Set()
    const tracks = []

    for (const item of results) {
        if (item.wrapperType !== 'track' || item.kind !== 'song') continue
        if (!item.trackId || !item.trackName || !item.artistName || !item.previewUrl) continue
        if (!artistMatches(groupName, item.artistName)) continue
        if (VERSION_PATTERN.test(item.trackName)) continue

        const key = baseTitle(item.trackName)
        if (!key || seenTitles.has(key)) continue
        seenTitles.add(key)

        const releaseYear = item.releaseDate
            ? Number.parseInt(String(item.releaseDate).slice(0, 4), 10) || null
            : null

        tracks.push({
            itunes_track_id: Number(item.trackId),
            title: String(item.trackName).trim(),
            artist_name: String(item.artistName).trim(),
            release_year: releaseYear,
            preview_ms: 30000,
            clip_start_ms: 0,
            search_terms: '',
            preview_url: String(item.previewUrl),
            artwork_url: upgradeArtwork(item.artworkUrl100 ?? item.artworkUrl60),
            track_view_url: item.trackViewUrl ? String(item.trackViewUrl) : null,
        })

        if (tracks.length >= maxTracks) break
    }

    return tracks
}

async function main() {
    const args = process.argv.slice(2)
    let maxTracks = DEFAULT_MAX_TRACKS
    const groups = []

    for (let i = 0; i < args.length; i += 1) {
        if (args[i] === '--max' && args[i + 1]) {
            maxTracks = Number.parseInt(args[i + 1], 10) || DEFAULT_MAX_TRACKS
            i += 1
        } else if (!args[i].startsWith('--')) {
            groups.push(args[i])
        }
    }

    if (groups.length === 0) {
        console.error('Usage: node scripts/music/discover.mjs [--max 15] <group...>')
        process.exit(1)
    }

    if (!existsSync(REVIEW_DIR)) mkdirSync(REVIEW_DIR, { recursive: true })

    for (let i = 0; i < groups.length; i += 1) {
        const groupName = groups[i]
        try {
            const tracks = await searchGroup(groupName, maxTracks)
            const outPath = join(REVIEW_DIR, `${slugify(groupName)}.json`)
            const doc = {
                group_name: groupName,
                discovered_at: new Date().toISOString(),
                tracks,
            }
            writeFileSync(outPath, JSON.stringify(doc, null, 2) + '\n', 'utf8')
            console.log(`[${i + 1}/${groups.length}] ${groupName}: ${tracks.length} tracks -> ${outPath}`)
        } catch (err) {
            console.error(`[${i + 1}/${groups.length}] ${groupName}: ERROR ${err.message}`)
        }
        if (i < groups.length - 1) await sleep(REQUEST_GAP_MS)
    }
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
