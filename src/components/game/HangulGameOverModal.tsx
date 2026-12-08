'use client'

import { useEffect, useState } from 'react'
import FireIcon from '@/components/icons/FireIcon'

interface HangulGameOverModalProps {
    isOpen: boolean
    currentStreak: number
    onPlayAgain: () => void
}

export default function HangulGameOverModal({
    isOpen,
    currentStreak,
    onPlayAgain,
}: HangulGameOverModalProps) {
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => setIsVisible(true), 100)
        } else {
            setIsVisible(false)
        }
    }, [isOpen])

    if (!isOpen) return null

    return (
        <div
            className={`pointer-events-none absolute inset-0 z-[250] flex items-center justify-center transition-opacity duration-300 ${
                isVisible ? 'opacity-100' : 'opacity-0'
            }`}
        >
            <div className='absolute inset-0 bg-black/70 backdrop-blur-md' />
            <div className='relative z-10 flex flex-col items-center gap-6 px-8'>
                <div className='text-center'>
                    <h2 className='mb-4 text-5xl font-black text-white uppercase'>
                        Game Over
                    </h2>
                    <p className='flex items-center justify-center gap-1 text-2xl font-semibold text-white/90'>
                        Your streak:{' '}
                        <span className='font-black text-white'></span>
                        {currentStreak} <FireIcon size={32} />
                    </p>
                </div>
                <div className='flex flex-col gap-3'>
                    <button
                        onClick={onPlayAgain}
                        className='pointer-events-auto cursor-pointer rounded-full bg-pink-500 px-6 py-2 text-lg font-bold text-white transition-all hover:bg-pink-600'
                    >
                        PLAY AGAIN
                    </button>
                </div>
            </div>
        </div>
    )
}

