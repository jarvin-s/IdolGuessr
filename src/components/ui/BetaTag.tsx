'use client'

import InfoTooltip from '@/components/ui/InfoTooltip'

const MESSAGE =
    'Ranks and ratings will be reset once multiplayer is stable and out of beta.'

export default function BetaTag() {
    return (
        <InfoTooltip
            label='About ranked beta'
            buttonClassName='cursor-pointer rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide text-amber-950 uppercase dark:bg-amber-400/15 dark:text-amber-200'
            panelClassName='absolute top-6 left-1/2 z-30 w-56 -translate-x-1/2 rounded-md border border-gray-200 bg-white p-3 text-left text-xs leading-relaxed font-normal tracking-normal text-black normal-case shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
            content={MESSAGE}
        >
            Beta
        </InfoTooltip>
    )
}
