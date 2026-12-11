import type { ReactNode } from 'react'

const buttonClass =
    'flex w-22.5 cursor-pointer flex-col items-center justify-center bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:bg-zinc-800 dark:hover:bg-zinc-700'

const borders = {
    default: 'border dark:border-zinc-600',
    pink: 'border-2 border-pink-500',
    amber: 'border border-amber-500',
} as const

const badgeColors = {
    pink: 'bg-pink-500',
    amber: 'bg-amber-500',
} as const

export default function ModeButton({
    label,
    onClick,
    icon,
    badge,
    accent = 'default',
}: {
    label: string
    onClick: () => void
    icon: ReactNode
    badge?: string
    accent?: keyof typeof borders
}) {
    return (
        <div className='relative flex flex-row items-center justify-center'>
            {badge && accent !== 'default' ? (
                <span
                    className={`absolute -top-2 z-10 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase ${badgeColors[accent]}`}
                >
                    {badge}
                </span>
            ) : null}
            <button
                type='button'
                onClick={onClick}
                className={`${buttonClass} ${borders[accent]}`}
            >
                {icon}
                {label}
            </button>
        </div>
    )
}
