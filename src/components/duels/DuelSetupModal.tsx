'use client'

import { useState } from 'react'
import DuelConfigForm from '@/components/duels/DuelConfigForm'
import { loadDuelConfig, normalizeDuelConfig, saveDuelConfig } from '@/lib/duels/config'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import type { DuelConfig } from '@/lib/duels/types'

export default function DuelSetupModal({
    open,
    onClose,
    onQuickMatch,
    busy = false,
    error = '',
}: {
    open: boolean
    onClose: () => void
    onQuickMatch: (config: DuelConfig) => void
    busy?: boolean
    error?: string
}) {
    const [config, setConfig] = useState<DuelConfig>(() =>
        normalizeDuelConfig({
            ...loadDuelConfig('visual'),
            game_mode: 'visual',
            pressure_seconds: PRESSURE_SECONDS,
        })
    )

    if (!open) return null

    const update = (next: DuelConfig) => {
        const visual = normalizeDuelConfig({
            ...next,
            game_mode: 'visual',
            pressure_seconds: PRESSURE_SECONDS,
        })
        setConfig(visual)
        saveDuelConfig({
            ...visual,
            pressure_seconds: loadDuelConfig().pressure_seconds,
        })
    }

    return (
        <div className='fixed inset-0 z-600 overflow-y-auto bg-black/40 px-3 sm:px-4'>
            <div className='flex min-h-full items-center justify-center py-4 sm:py-8'>
                <div
                    className='modal-fade-in relative w-full max-w-lg rounded-2xl bg-white p-4 text-center shadow-xl sm:p-6 dark:bg-zinc-900'
                    role='dialog'
                    aria-modal='true'
                    aria-labelledby='duel-setup-title'
                >
                    <button
                        type='button'
                        onClick={onClose}
                        className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        aria-label='Back'
                    >
                        <CloseIcon />
                    </button>
                    <h2 id='duel-setup-title' className='text-2xl font-bold'>
                        Quick match
                    </h2>
                    <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                        Pick the idols, then wait for an opponent
                    </p>
                    <div className='mt-6 text-left'>
                        <DuelConfigForm value={config} onChange={update} lockVisual />
                    </div>
                    <button
                        type='button'
                        disabled={busy}
                        onClick={() =>
                            onQuickMatch({
                                ...config,
                                game_mode: 'visual',
                                pressure_seconds: PRESSURE_SECONDS,
                            })
                        }
                        className='mt-5 flex w-full cursor-pointer items-center justify-center rounded-full bg-pink-600 px-4 py-1.5 font-semibold text-white transition-colors hover:bg-pink-700 disabled:opacity-50'
                    >
                        Find opponent
                    </button>
                    {error ? <p className='mt-3 text-sm text-red-600'>{error}</p> : null}
                </div>
            </div>
        </div>
    )
}

function CloseIcon() {
    return (
        <svg className='h-4 w-4 text-gray-600 dark:text-zinc-400' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
            <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M6 18L18 6M6 6l12 12' />
        </svg>
    )
}
