'use client'

import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
import { PRESSURE_SECONDS } from '@/lib/duels/constants'
import { defaultMaxGuesses, guessOptionsFor } from '@/lib/duels/config'
import { IMAGE_MODE_LABELS, type ImageMode } from '@/utils/difficulty'
import { formatGenFilter, INFINITE_GEN_OPTIONS } from '@/utils/genFilter'
import type { DuelConfig, DuelGameMode, DuelGroup } from '@/lib/duels/types'

const GROUPS: DropdownOption<DuelGroup>[] = [
    { value: 'both', label: 'Both' },
    { value: 'boy-group', label: 'Boy groups' },
    { value: 'girl-group', label: 'Girl groups' },
]

const MODES: DropdownOption<DuelGameMode>[] = [
    { value: 'visual', label: 'Visual' },
    { value: 'classic', label: 'Classic' },
]

const IMAGE_MODES: DropdownOption<ImageMode>[] = (['pixelated', 'zoom'] as ImageMode[]).map((mode) => ({
    value: mode,
    label: IMAGE_MODE_LABELS[mode],
}))

export default function DuelConfigForm({
    value,
    onChange,
    disabled = false,
    lockVisual = false,
}: {
    value: DuelConfig
    onChange: (config: DuelConfig) => void
    disabled?: boolean
    lockVisual?: boolean
}) {
    const classic = !lockVisual && value.game_mode === 'classic'
    const modes = lockVisual
        ? MODES.map((mode) =>
              mode.value === 'classic' ? { ...mode, disabled: true, badge: 'Party' } : mode
          )
        : MODES

    return (
        <div className='space-y-4 text-left'>
            <div className='grid grid-cols-2 gap-3'>
                <Dropdown
                    label='Game mode'
                    options={modes}
                    value={lockVisual ? 'visual' : value.game_mode}
                    onChange={(game_mode) =>
                        onChange({
                            ...value,
                            game_mode,
                            max_guesses: (guessOptionsFor(game_mode) as readonly number[]).includes(
                                value.max_guesses
                            )
                                ? value.max_guesses
                                : defaultMaxGuesses(game_mode),
                        })
                    }
                    disabled={disabled}
                />
                <Dropdown
                    label='Group'
                    options={GROUPS}
                    value={value.group}
                    onChange={(group) => onChange({ ...value, group })}
                    disabled={disabled}
                />
                {classic ? null : (
                    <Dropdown
                        label='Image style'
                        options={IMAGE_MODES}
                        value={value.image_mode}
                        onChange={(image_mode) => onChange({ ...value, image_mode })}
                        disabled={disabled}
                    />
                )}
                <Dropdown
                    multiple
                    label='Generation'
                    options={INFINITE_GEN_OPTIONS}
                    value={value.gens}
                    summary={formatGenFilter(value.gens)}
                    onChange={(gens) => onChange({ ...value, gens: [...gens].sort((a, b) => a - b) })}
                    disabled={disabled}
                />
            </div>
            <p className='text-xs text-gray-500 dark:text-zinc-400'>
                {classic
                    ? `Classic has no guess limit. Fewer guesses and a faster solve score more. The first correct answer starts a ${PRESSURE_SECONDS} second timer.`
                    : `Visual rounds keep a guess limit. The first correct answer starts a ${PRESSURE_SECONDS} second timer. Duels has no hints or skips.`}
            </p>
        </div>
    )
}
