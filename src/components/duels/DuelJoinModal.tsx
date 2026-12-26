'use client'

import { useRef, useState } from 'react'
import DuelReconnectNotice from '@/components/duels/DuelReconnectNotice'
import { nicknameFormatMessage } from '@/lib/nickname/format'
import { useNicknameCheck } from '@/hooks/useNicknameCheck'
import PinkButton from '../ui/PinkButton'

const CODE_LENGTH = 6
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export default function DuelJoinModal({
    open,
    onClose,
    onJoin,
    onCodeChange,
    joining = false,
    error = '',
    askNickname = false,
    onReconnect,
}: {
    open: boolean
    onClose: () => void
    onJoin: (code: string, nickname: string) => void
    onCodeChange?: () => void
    joining?: boolean
    error?: string
    askNickname?: boolean
    onReconnect?: () => void
}) {
    const [chars, setChars] = useState<string[]>(() =>
        Array(CODE_LENGTH).fill('')
    )
    const [nickname, setNickname] = useState('')
    const [localError, setLocalError] = useState('')
    const inputs = useRef<Array<HTMLInputElement | null>>([])
    const nicknameCheck = useNicknameCheck(nickname)

    if (!open) return null

    const code = chars.join('')

    const focusAt = (index: number) => {
        const input =
            inputs.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]
        input?.focus()
        input?.select()
    }

    const writeFrom = (index: number, raw: string) => {
        const letters = raw
            .toUpperCase()
            .split('')
            .filter((letter) => CODE_ALPHABET.includes(letter))
            .slice(0, CODE_LENGTH - index)
        if (letters.length === 0) return
        setChars((prev) => {
            const next = [...prev]
            letters.forEach((letter, offset) => {
                next[index + offset] = letter
            })
            return next
        })
        setLocalError('')
        onCodeChange?.()
        focusAt(Math.min(index + letters.length, CODE_LENGTH - 1))
    }

    const join = async () => {
        if (joining) return
        if (code.length !== CODE_LENGTH) {
            setLocalError('Enter the 6 character lobby code.')
            return
        }
        const name = nickname.trim()
        if (askNickname) {
            const format = nicknameFormatMessage(name)
            if (format) {
                setLocalError(format)
                return
            }
            const { nicknameBlocked } = await import('@/lib/nickname/matcher')
            if (nicknameBlocked(name)) {
                setLocalError("That nickname isn't allowed.")
                return
            }
        }
        setLocalError('')
        onJoin(code, askNickname ? name : '')
    }

    return (
        <div className='fixed inset-0 z-600 flex items-center justify-center overflow-y-auto bg-black/40 px-3 py-4 sm:px-4'>
            <div
                className='modal-fade-in relative my-auto w-full max-w-sm rounded-2xl bg-white p-4 text-center shadow-xl sm:p-6 dark:bg-zinc-900'
                role='dialog'
                aria-modal='true'
                aria-labelledby='duel-join-title'
            >
                <button
                    type='button'
                    onClick={onClose}
                    className='absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                    aria-label='Back'
                >
                    <CloseIcon />
                </button>
                <h2 id='duel-join-title' className='text-2xl font-bold'>
                    Join lobby
                </h2>
                <p className='mt-2 text-base text-gray-500 dark:text-zinc-400'>
                    Enter the 6 character code from your friend
                </p>
                <div
                    className='mt-6 grid grid-cols-6 gap-1.5 sm:gap-2'
                    role='group'
                    aria-label='Lobby code'
                >
                    {chars.map((char, index) => (
                        <input
                            key={index}
                            ref={(element) => {
                                inputs.current[index] = element
                            }}
                            value={char}
                            autoFocus={index === 0}
                            autoCapitalize='characters'
                            autoComplete={index === 0 ? 'one-time-code' : 'off'}
                            inputMode='text'
                            aria-label={`Character ${index + 1} of ${CODE_LENGTH}`}
                            maxLength={1}
                            className='aspect-square w-full min-w-0 rounded-lg border border-gray-300 bg-white text-center text-lg text-black outline-none focus:border-gray-900 sm:text-xl dark:border-zinc-600 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300'
                            onFocus={(event) => event.target.select()}
                            onChange={(event) =>
                                writeFrom(index, event.target.value)
                            }
                            onPaste={(event) => {
                                event.preventDefault()
                                writeFrom(
                                    index,
                                    event.clipboardData.getData('text')
                                )
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    join()
                                    return
                                }
                                if (event.key === 'ArrowLeft') {
                                    event.preventDefault()
                                    focusAt(index - 1)
                                    return
                                }
                                if (event.key === 'ArrowRight') {
                                    event.preventDefault()
                                    focusAt(index + 1)
                                    return
                                }
                                if (event.key !== 'Backspace') return
                                event.preventDefault()
                                if (chars[index]) {
                                    setChars((prev) => {
                                        const next = [...prev]
                                        next[index] = ''
                                        return next
                                    })
                                    setLocalError('')
                                    onCodeChange?.()
                                    return
                                }
                                if (index === 0) return
                                setChars((prev) => {
                                    const next = [...prev]
                                    next[index - 1] = ''
                                    return next
                                })
                                setLocalError('')
                                onCodeChange?.()
                                focusAt(index - 1)
                            }}
                        />
                    ))}
                </div>
                {askNickname ? (
                    <label className='mt-5 block text-left'>
                        <span className='text-sm text-gray-500 dark:text-zinc-400'>
                            Nickname
                        </span>
                        <input
                            value={nickname}
                            onChange={(event) => {
                                setNickname(event.target.value)
                                setLocalError('')
                            }}
                            onFocus={nicknameCheck.arm}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') void join()
                            }}
                            maxLength={20}
                            autoComplete='off'
                            aria-label='Nickname'
                            placeholder='Letters, numbers, or underscores'
                            className='mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-black outline-none focus:border-gray-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300'
                        />
                    </label>
                ) : null}
                <PinkButton
                    className='mt-4'
                    onClick={() => void join()}
                    disabled={
                        joining ||
                        (askNickname &&
                            (nicknameCheck.blocked || nicknameCheck.checking))
                    }
                >
                    {joining ? 'Joining…' : 'Join'}
                </PinkButton>
                {onReconnect ? (
                    <div className='mt-4'>
                        <DuelReconnectNotice
                            onReconnect={onReconnect}
                            compact
                        />
                    </div>
                ) : nicknameCheck.blocked ? (
                    <p className='mt-3 text-sm text-red-600'>
                        That nickname isn&apos;t allowed.
                    </p>
                ) : error || localError ? (
                    <p className='mt-3 text-sm text-red-600'>
                        {error || localError}
                    </p>
                ) : null}
            </div>
        </div>
    )
}

function CloseIcon() {
    return (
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
    )
}
