import type { ButtonHTMLAttributes } from 'react'
import localFont from 'next/font/local'

const maleoTrials = localFont({
    src: '../../../public/fonts/maleotrials-black.otf',
})

const SIZES = {
    md: 'px-4 py-1',
    classic: 'px-4 py-1',
    visual: 'px-4 py-1',
} as const

type PinkButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    size?: keyof typeof SIZES
}

export default function PinkButton({
    size = 'md',
    className = '',
    type = 'button',
    ...props
}: PinkButtonProps) {
    return (
        <button
            type={type}
            className={`cursor-pointer rounded-full bg-pink-600 text-xl font-bold text-white uppercase transition-colors hover:bg-pink-500 disabled:cursor-not-allowed disabled:opacity-40 ${maleoTrials.className} ${SIZES[size]} ${className}`.trim()}
            {...props}
        />
    )
}
