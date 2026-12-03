'use client'

import { QRCodeSVG } from 'qrcode.react'

export default function DuelInviteQr({
    inviteUrl,
    copied,
    code,
    onCopy,
}: {
    inviteUrl: string
    copied: boolean
    code: string
    onCopy: () => void
}) {
    return (
        <button
            type='button'
            onClick={onCopy}
            title='Copy invite link'
            aria-label={
                copied
                    ? 'Invite link copied'
                    : `Copy invite link for party ${code}`
            }
            className='shrink-0 cursor-pointer rounded-md bg-white p-1.5 ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-600'
        >
            <QRCodeSVG
                value={inviteUrl}
                size={112}
                marginSize={0}
                className='h-16 w-16 sm:h-20 sm:w-20 md:h-24 md:w-24'
            />
        </button>
    )
}
