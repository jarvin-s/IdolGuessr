export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

export const AVATAR_ACCEPT = '.jpg,.jpeg,.png,.webp'

const KINDS = {
    jpg: { ext: 'jpg', mime: 'image/jpeg' },
    jpeg: { ext: 'jpg', mime: 'image/jpeg' },
    png: { ext: 'png', mime: 'image/png' },
    webp: { ext: 'webp', mime: 'image/webp' },
} as const

export type AvatarExt = 'jpg' | 'png' | 'webp'

export function avatarKind(filename: string, mime: string) {
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''
    const kind = KINDS[ext as keyof typeof KINDS]
    if (!kind || mime !== kind.mime) return null
    return kind
}

export function avatarBytesMatch(ext: AvatarExt, bytes: Uint8Array) {
    if (ext === 'jpg') {
        return (
            bytes.length >= 3 &&
            bytes[0] === 0xff &&
            bytes[1] === 0xd8 &&
            bytes[2] === 0xff
        )
    }
    if (ext === 'png') {
        const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
        return (
            bytes.length >= signature.length &&
            signature.every((byte, index) => bytes[index] === byte)
        )
    }
    if (bytes.length < 12) return false
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
    return riff === 'RIFF' && webp === 'WEBP'
}
