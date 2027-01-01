'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { clearAllBrowserSessions } from '@/lib/browserSession'
import {
    databaseChoiceCookie,
    isDatabaseSwitchHost,
    type DatabaseChoice,
} from '@/lib/supabase/databaseChoice'
import { usesTestDatabase } from '@/lib/supabase/env'

function expireSupabaseAuthCookies() {
    if (typeof document === 'undefined') return
    for (const part of document.cookie.split(';')) {
        const name = part.trim().split('=')[0]
        if (!name.startsWith('sb-')) continue
        document.cookie = `${name}=; path=/; max-age=0; samesite=lax`
    }
}

export default function DatabaseSwitch() {
    const reduced = useReducedMotion() === true
    const [visible, setVisible] = useState(false)
    const [useTest, setUseTest] = useState(false)

    useEffect(() => {
        const allowed = isDatabaseSwitchHost(window.location.hostname)
        setVisible(allowed)
        if (allowed) setUseTest(usesTestDatabase())
    }, [])

    if (!visible) return null

    const choice: DatabaseChoice = useTest ? 'test' : 'production'
    const nextChoice: DatabaseChoice = useTest ? 'production' : 'test'

    const switchDatabase = () => {
        if (!isDatabaseSwitchHost(window.location.hostname)) return
        clearAllBrowserSessions()
        expireSupabaseAuthCookies()
        document.cookie = databaseChoiceCookie(nextChoice)
        window.location.reload()
    }

    return (
        <motion.div
            className='fixed right-3 bottom-3 z-[80] flex items-center gap-2 rounded-full border border-zinc-300 bg-white/95 px-2 py-1.5 text-xs font-semibold tracking-wide text-zinc-800 shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-100'
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.2 }}
        >
            <span
                className={
                    useTest
                        ? 'rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                        : 'rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                }
            >
                {useTest ? 'TEST DB' : 'PROD DB'}
            </span>
            <button
                type='button'
                onClick={switchDatabase}
                className='rounded-full bg-zinc-900 px-2.5 py-0.5 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
            >
                Switch to {nextChoice === 'test' ? 'test' : 'prod'}
            </button>
            <span className='sr-only'>Active database: {choice}</span>
        </motion.div>
    )
}
