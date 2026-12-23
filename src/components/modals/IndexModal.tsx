import Image from 'next/image'
import { useState, useEffect } from 'react'
import ClassicIcon from '@/components/icons/ClassicIcon'
import HangulIcon from '@/components/icons/HangulIcon'
import MaskIcon from '@/components/icons/MaskIcon'
import SongIcon from '@/components/icons/SongIcon'
import UnshuffledIcon from '@/components/icons/UnshuffledIcon'
import { isSongModeEnabled } from '@/lib/music'
import MultiplayerModeModal from '@/components/modals/MultiplayerModeModal'
import ModeButton from '@/components/modals/ModeButton'
import VisualModeModal from '@/components/modals/VisualModeModal'
import GameModeModal from '@/components/modals/GameModeModal'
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
    onSong?: () => void
    onSongDaily?: () => void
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
    onSong,
    onSongDaily,
    onClassic,
    onClassicDaily,
}: IndexModalProps) {
    const [isClosing, setIsClosing] = useState(false)
    const [visualOpen, setVisualOpen] = useState(false)
    const [unshuffledOpen, setUnshuffledOpen] = useState(false)
    const [songOpen, setSongOpen] = useState(false)
    const [classicOpen, setClassicOpen] = useState(false)
    const [multiplayerOpen, setMultiplayerOpen] = useState(false)
    const [dailyCount, setDailyCount] = useState<number | null>(null)
    const [todayLabel, setTodayLabel] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) {
            setVisualOpen(false)
            setUnshuffledOpen(false)
            setSongOpen(false)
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
                        alt='IdolGuessr Logo'
                        width={350}
                        height={350}
                        className='h-auto w-auto dark:invert'
                        style={{ colorScheme: 'light' }}
                    />
                </div>

                <p className='text-xl md:text-2xl'>
                    Guess your favorite K-pop idol in different ways!
                </p>

                <div className='mt-8 grid grid-cols-2 justify-items-center gap-3 md:flex md:justify-center [&>*:last-child:nth-child(odd)]:col-span-2'>
                    <ModeButton
                        label='Classic'
                        badge='Most played'
                        accent='pink'
                        onClick={() => setClassicOpen(true)}
                        icon={<ClassicIcon size={36} />}
                    />
                    <ModeButton
                        label='Visual'
                        onClick={() => setVisualOpen(true)}
                        icon={<MaskIcon src='/icons/image.svg' size={36} />}
                    />
                    <ModeButton
                        label='Unshuffled'
                        onClick={handleUnshuffled}
                        icon={<UnshuffledIcon size={36} />}
                    />
                    {isSongModeEnabled() && (
                        <ModeButton
                            label='Song'
                            onClick={() => setSongOpen(true)}
                            icon={<SongIcon size={36} />}
                        />
                    )}
                    <ModeButton
                        label='Hangul'
                        onClick={handleHangul}
                        icon={<HangulIcon size={36} />}
                    />
                    <ModeButton
                        label='Multiplayer'
                        badge='Beta'
                        accent='amber'
                        onClick={() => setMultiplayerOpen(true)}
                        icon={<MaskIcon src='/icons/people.svg' size={36} />}
                    />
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
            <GameModeModal
                game='unshuffled'
                open={unshuffledOpen}
                onClose={() => setUnshuffledOpen(false)}
                onDaily={() => onUnshuffledDaily?.()}
                onUnlimited={() => onUnshuffled?.()}
            />
            <GameModeModal
                game='song'
                open={songOpen}
                onClose={() => setSongOpen(false)}
                onDaily={() => onSongDaily?.()}
                onUnlimited={() => onSong?.()}
            />
            <GameModeModal
                game='classic'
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
