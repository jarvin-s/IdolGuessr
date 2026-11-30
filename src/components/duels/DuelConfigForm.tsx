'use client'

import Dropdown, { type DropdownOption } from '@/components/duels/Dropdown'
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
    { value: 'classic', label: 'Classic', disabled: true, badge: 'Soon' },
    { value: 'unshuffled', label: 'Unshuffled', disabled: true, badge: 'Soon' },
]

const IMAGE_MODES: DropdownOption<ImageMode>[] = (['pixelated', 'zoom'] as ImageMode[]).map((mode) => ({
    value: mode,
    label: IMAGE_MODE_LABELS[mode],
}))

export default function DuelConfigForm({
    value,
    onChange,
    disabled = false,
}: {
    value: DuelConfig
    onChange: (config: DuelConfig) => void
    disabled?: boolean
}) {
    return (
        <div className='space-y-4 text-left'>
            <div className='grid grid-cols-2 gap-3'>
                <Dropdown
                    label='Game mode'
                    options={MODES}
                    value={value.game_mode}
                    onChange={(game_mode) => onChange({ ...value, game_mode })}
                    disabled={disabled}
                />
                <Dropdown
                    label='Group'
                    options={GROUPS}
                    value={value.group}
                    onChange={(group) => onChange({ ...value, group })}
                    disabled={disabled}
                />
                <Dropdown
                    label='Image style'
                    options={IMAGE_MODES}
                    value={value.image_mode}
                    onChange={(image_mode) => onChange({ ...value, image_mode })}
                    disabled={disabled}
                />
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
                Each round has 6 guesses. Duels has no hints or skips.
            </p>
        </div>
    )
}
