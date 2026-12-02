'use client'

import { motion } from 'motion/react'

export const POOL_EXHAUSTED_LEAD = 'All idols from your pool have been used.'
export const POOL_EXHAUSTED_DETAIL = 'Choose a different pool to keep playing.'
export const POOL_EXHAUSTED_MESSAGE = `${POOL_EXHAUSTED_LEAD} ${POOL_EXHAUSTED_DETAIL}`

export default function PoolExhaustedOverlay({
    onChangeFilters,
}: {
    onChangeFilters: () => void
}) {
    return (
        <motion.div
            className='absolute inset-0 z-[250] flex items-center justify-center bg-black/70 px-8 backdrop-blur-md'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            role='status'
        >
            <div className='flex max-w-xs flex-col items-center gap-6 text-center'>
                <p className='text-lg font-semibold text-white'>
                    {POOL_EXHAUSTED_LEAD}
                </p>
                <p className='text-sm text-white/80'>{POOL_EXHAUSTED_DETAIL}</p>
                <button
                    type='button'
                    onClick={onChangeFilters}
                    className='cursor-pointer rounded-full bg-pink-500 px-6 py-2 text-lg font-bold text-white transition-colors hover:bg-pink-600'
                >
                    Change filters
                </button>
            </div>
        </motion.div>
    )
}
