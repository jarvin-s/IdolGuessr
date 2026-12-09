import Image from 'next/image'
import { useState, useEffect } from 'react'
import ClassicIcon from '@/components/icons/ClassicIcon'
import HangulIcon from '@/components/icons/HangulIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import UnshuffledIcon from '@/components/icons/UnshuffledIcon'
import ClassicModeModal from '@/components/classic/ClassicModeModal'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import VisualModeModal from '@/components/modals/VisualModeModal'
import UnshuffledModeModal from '@/components/unshuffled/UnshuffledModeModal'
import { getDailyCount } from '@/lib/supabase'

interface IndexModalProps {
    isOpen: boolean
    onDaily: () => void
    onInfinite: () => void
    onHangul: () => void
    onChallenge?: () => void
    onDuels?: () => void
    onParty?: () => void
    onUnshuffled?: () => void
    onUnshuffledDaily?: () => void
    onClassic?: () => void
    onClassicDaily?: () => void
}

export default function IndexModal({
    isOpen,
    onDaily,
    onInfinite,
    onHangul,
    onChallenge,
    onDuels,
    onParty,
    onUnshuffled,
    onUnshuffledDaily,
    onClassic,
    onClassicDaily,
}: IndexModalProps) {
    const [isClosing, setIsClosing] = useState(false)
    const [visualOpen, setVisualOpen] = useState(false)
    const [unshuffledOpen, setUnshuffledOpen] = useState(false)
    const [classicOpen, setClassicOpen] = useState(false)
    const [multiplayerOpen, setMultiplayerOpen] = useState(false)
    const [dailyCount, setDailyCount] = useState<number | null>(null)
    const [todayLabel, setTodayLabel] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) {
            setVisualOpen(false)
            setUnshuffledOpen(false)
            setClassicOpen(false)
            setMultiplayerOpen(false)
        }
    }, [isOpen])

    useEffect(() => {
        setTodayLabel(
            new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
            })
        )
    }, [])

    useEffect(() => {
        if (isOpen) {
            setIsClosing(false)
            getDailyCount()
                .then(setDailyCount)
                .catch(() => setDailyCount(0))
        }
    }, [isOpen])

    if (!isOpen) {
        return null
    }

    const handleDaily = () => {
        setIsClosing(true)
        setTimeout(() => {
            onDaily()
        }, 300)
    }

    const handleInfinite = () => {
        onInfinite()
    }

    const handleHangul = () => {
        onHangul()
    }

    const handleUnshuffled = () => {
        setUnshuffledOpen(true)
    }

    return (
        <div
            className={`fixed inset-0 z-500 flex items-center justify-center bg-white transition-opacity duration-300 dark:bg-zinc-950 ${isClosing ? 'opacity-0' : 'opacity-100'}`}
        >
            <div
                className={`flex w-full max-w-2xl flex-col items-center px-6 text-center transition-transform duration-300 ${isClosing ? 'scale-95' : 'scale-100'}`}
            >
                <div className='mb-8 flex items-center justify-center'>
                    <Image
                        src='/images/idolguessr-logo.webp'
                        alt='Classicr Logo'
                        width={350}
                        height={350}
                        className='h-auto w-auto dark:invert'
                    />
                </div>

                <p className='text-xl font-bold md:text-2xl'>
                    Guess your favorite K-pop idol in different ways!
                </p>

                <div className='mt-8 grid grid-cols-2 justify-items-center gap-3 md:flex md:justify-center [&>*:last-child:nth-child(odd)]:col-span-2'>
                    <div className='relative flex flex-row items-center justify-center'>
                        <span className='absolute -top-2 z-10 rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase'>
                            Most played
                        </span>
                        <button
                            onClick={() => setClassicOpen(true)}
                            className='flex w-22.5 cursor-pointer flex-col items-center justify-center border-2 border-pink-500 bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            <ClassicIcon size={36} />
                            Classic
                        </button>
                    </div>
                    <div className='relative flex flex-row items-center justify-center'>
                        <button
                            onClick={() => setVisualOpen(true)}
                            className='flex w-22.5 cursor-pointer flex-col items-center justify-center border bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            <MaskIcon src='/icons/image.svg' size={36} />
                            Visual
                        </button>
                    </div>
                    <div className='relative flex flex-row items-center justify-center'>
                        <button
                            onClick={handleUnshuffled}
                            className='flex w-22.5 cursor-pointer flex-col items-center justify-center border bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            <UnshuffledIcon size={36} />
                            Unshuffled
                        </button>
                    </div>
                    <div className='relative flex flex-row items-center justify-center'>
                        <button
                            onClick={handleHangul}
                            className='flex w-22.5 cursor-pointer flex-col items-center justify-center border bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            <HangulIcon size={36} />
                            Hangul
                        </button>
                    </div>
                    <div className='relative flex flex-row items-center justify-center'>
                        <span className='absolute -top-2 z-10 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase'>
                            Beta
                        </span>
                        <button
                            onClick={() => setMultiplayerOpen(true)}
                            className='flex w-22.5 cursor-pointer flex-col items-center justify-center border border-amber-500 bg-[#f3f3f3] p-3 hover:bg-[#dbdbdb] dark:bg-zinc-800 dark:hover:bg-zinc-700'
                        >
                            <MaskIcon src='/icons/people.svg' size={36} />
                            Multiplayer
                        </button>
                    </div>
                </div>

                <h1 className='mt-6 text-xl font-bold'>
                    {todayLabel ?? '\u00A0'}
                </h1>
                <p className='text-lg'>Daily #{dailyCount ?? ''}</p>
            </div>
            <VisualModeModal
                open={visualOpen}
                onClose={() => setVisualOpen(false)}
                onDaily={handleDaily}
                onInfinite={handleInfinite}
                onChallenge={() => onChallenge?.()}
            />
            <UnshuffledModeModal
                open={unshuffledOpen}
                onClose={() => setUnshuffledOpen(false)}
                onDaily={() => onUnshuffledDaily?.()}
                onUnlimited={() => onUnshuffled?.()}
            />
            <ClassicModeModal
                open={classicOpen}
                onClose={() => setClassicOpen(false)}
                onDaily={() => onClassicDaily?.()}
                onUnlimited={() => onClassic?.()}
            />
            <MultiplayerModeModal
                open={multiplayerOpen}
                onClose={() => setMultiplayerOpen(false)}
                onDuels={() => onDuels?.()}
                onParty={() => onParty?.()}
            />
        </div>
    )
}
