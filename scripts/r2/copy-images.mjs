import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    HeadObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3'

const EXPECTED_COUNT = 330
const BUCKETS = process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['idolguessr-images-dev', 'idolguessr-images']
const CACHE_CONTROL = 'public, max-age=31536000, immutable'
const here = dirname(fileURLToPath(import.meta.url))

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

function md5Of(body) {
    return createHash('md5').update(body).digest('hex')
}

function etagMd5(etag) {
    return String(etag ?? '')
        .replaceAll('"', '')
        .split('-')[0]
}

async function mapPool(items, limit, worker) {
    const queue = items.slice()
    const workers = Array.from({ length: limit }, async () => {
        while (queue.length > 0) {
            const item = queue.shift()
            await worker(item)
        }
    })
    await Promise.all(workers)
}

async function download(url, item) {
    let response
    for (let attempt = 0; attempt < 6; attempt += 1) {
        response = await fetch(url)
        if (response.status !== 429 && response.status !== 503) break
        await new Promise((resolve) =>
            setTimeout(resolve, 1000 * (attempt + 1))
        )
    }
    if (!response?.ok) {
        throw new Error(
            `${item.name}: download ${response?.status ?? 'failed'}`
        )
    }
    const body = Buffer.from(await response.arrayBuffer())
    if (body.length !== item.size) {
        throw new Error(
            `${item.name}: integrity mismatch size ${body.length}/${item.size}`
        )
    }
    const contentType =
        body[0] === 0x89 && body[1] === 0x50
            ? 'image/png'
            : body.subarray(0, 4).toString() === 'RIFF' &&
                body.subarray(8, 12).toString() === 'WEBP'
              ? 'image/webp'
              : body[0] === 0xff && body[1] === 0xd8
                ? 'image/jpeg'
                : 'application/octet-stream'
    return { body, md5: md5Of(body), contentType }
}

async function objectMatches(client, bucket, key, md5, size, contentType) {
    try {
        const head = await client.send(
            new HeadObjectCommand({ Bucket: bucket, Key: key })
        )
        return (
            head.ContentLength === size &&
            (md5 === null || etagMd5(head.ETag) === md5) &&
            head.CacheControl === CACHE_CONTROL &&
            (contentType === null || head.ContentType === contentType)
        )
    } catch (error) {
        if (error?.$metadata?.httpStatusCode === 404) return false
        throw error
    }
}

async function countBucket(client, bucket, names) {
    let token
    let count = 0
    do {
        const page = await client.send(
            new ListObjectsV2Command({
                Bucket: bucket,
                ContinuationToken: token,
            })
        )
        for (const object of page.Contents ?? []) {
            if (names.has(object.Key)) count += 1
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined
    } while (token)
    return count
}

const root = join(here, '../..')
loadEnvFile(join(root, '.env'))
loadEnvFile(join(root, '.env.local'))

const accountId = required('R2_ACCOUNT_ID')
const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'))
if (!Array.isArray(manifest) || manifest.length !== EXPECTED_COUNT) {
    throw new Error(
        `manifest has ${manifest?.length ?? 0} files, expected ${EXPECTED_COUNT}`
    )
}

const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL_TEST ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
).replace(/\/+$/, '')
if (!supabaseUrl) throw new Error('NEXT_PUBLIC_SUPABASE_URL_TEST is not set')

const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: required('R2_ACCESS_KEY_ID'),
        secretAccessKey: required('R2_SECRET_ACCESS_KEY'),
    },
})

let uploaded = 0
let skipped = 0

await mapPool(manifest, 3, async (item) => {
    const key = item.name
    let present = true
    for (const bucket of BUCKETS) {
        if (
            !(await objectMatches(client, bucket, key, null, item.size, null))
        ) {
            present = false
            break
        }
    }
    if (present) {
        skipped += 1
        return
    }
    const { body, md5, contentType } = await download(
        `${supabaseUrl}/storage/v1/object/public/images/${key}`,
        item
    )
    const needsUpload = []
    for (const bucket of BUCKETS) {
        if (
            !(await objectMatches(
                client,
                bucket,
                key,
                md5,
                item.size,
                contentType
            ))
        ) {
            needsUpload.push(bucket)
        }
    }
    if (needsUpload.length === 0) {
        skipped += 1
        return
    }
    for (const bucket of needsUpload) {
        await client.send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: body,
                ContentType: contentType,
                CacheControl: CACHE_CONTROL,
            })
        )
        if (
            !(await objectMatches(
                client,
                bucket,
                key,
                md5,
                item.size,
                contentType
            ))
        ) {
            throw new Error(
                `${bucket}/${key}: uploaded object failed verification`
            )
        }
    }
    uploaded += 1
    if ((uploaded + skipped) % 30 === 0) {
        console.log(`${uploaded + skipped}/${EXPECTED_COUNT}`)
    }
})

const names = new Set(manifest.map((item) => item.name))
for (const bucket of BUCKETS) {
    const count = await countBucket(client, bucket, names)
    console.log(`${bucket}: ${count}`)
    if (count !== EXPECTED_COUNT) {
        throw new Error(
            `${bucket} has ${count} objects, expected ${EXPECTED_COUNT}`
        )
    }
}

console.log(`done uploaded=${uploaded} already_present=${skipped}`)
