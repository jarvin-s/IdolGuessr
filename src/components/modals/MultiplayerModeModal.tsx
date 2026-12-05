'use client'

interface MultiplayerModeModalProps {
    open: boolean
    onClose: () => void
    onDuels: () => void
    onParty: () => void
}

export default function MultiplayerModeModal({
    open,
    onClose,
    onDuels,
    onParty,
}: MultiplayerModeModalProps) {
    if (!open) return null

    return (
        <div className='fixed inset-0 z-[600] flex items-center justify-center bg-black/40 px-4'>
            <div
                className='modal-fade-in relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='multiplayer-mode-title'
            >
                <button
                    type='button'
                    onClick={onClose}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    aria-label='Close'
                >
                    <svg
                        className='h-4 w-4 text-gray-600 dark:text-zinc-400'
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                    >
                        <path
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            strokeWidth={2}
                            d='M6 18L18 6M6 6l12 12'
                        />
                    </svg>
                </button>
                <h2 id='multiplayer-mode-title' className='text-2xl font-bold'>
                    Multiplayer
                </h2>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    Play with other people
                </p>
                <div className='mt-6 flex flex-col items-center gap-3'>
                    <button
                        type='button'
                        onClick={onDuels}
                        className='flex w-[200px] cursor-pointer items-center justify-center gap-2 rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700'
                    >
                        <DuelsIcon />
                        Duels
                    </button>
                    <button
                        type='button'
                        onClick={onParty}
                        className='flex w-[200px] cursor-pointer items-center justify-center gap-2 rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700'
                    >
                        <PartyIcon />
                        Party
                    </button>
                </div>
            </div>
        </div>
    )
}

function DuelsIcon() {
    return <ModeIcon src='/icons/duel.svg' />
}

function PartyIcon() {
    return <ModeIcon src='/icons/people.svg' />
}

function ModeIcon({ src }: { src: string }) {
    return (
        <span
            aria-hidden
            className='inline-block h-6 w-6 bg-current mask-contain mask-center mask-no-repeat'
            style={{
                maskImage: `url(${src})`,
                WebkitMaskImage: `url(${src})`,
            }}
        />
    )
}
