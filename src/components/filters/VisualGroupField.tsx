'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import UnshuffledGroupFilterModal from '@/components/unshuffled/UnshuffledGroupFilterModal'
import { getVisualGroups, type VisualGroup } from '@/lib/visualGroups'
import { loadVisualGroups, saveVisualGroups } from '@/utils/visualGroups'

function formatGroupSelection(groups: string[]) {
    if (groups.length === 0) return 'All groups'
    if (groups.length === 1) return groups[0]
    return `${groups.length} groups`
}

function GroupFilterInfo() {
    const [open, setOpen] = useState(false)
    const [pinned, setPinned] = useState(false)
    const root = useRef<HTMLDivElement>(null)
    const shown = open || pinned

    useEffect(() => {
        if (!pinned) return
        const close = (event: MouseEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setPinned(false)
                setOpen(false)
            }
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setPinned(false)
                setOpen(false)
            }
        }
        window.addEventListener('mousedown', close)
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('mousedown', close)
            window.removeEventListener('keydown', onKey)
        }
    }, [pinned])

    return (
        <div ref={root} className='relative mb-1'>
            <div className='flex items-center gap-2'>
                <label className='text-sm font-medium text-gray-700 dark:text-zinc-300'>
                    Groups
                </label>
                <span className='rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase'>
                    New
                </span>
                <button
                    type='button'
                    aria-expanded={shown}
                    aria-label='About the group filter'
                    onMouseEnter={() => setOpen(true)}
                    onMouseLeave={() => setOpen(false)}
                    onClick={() => setPinned((current) => !current)}
                    className='flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-gray-300 text-sm font-bold text-gray-500 hover:border-gray-400 hover:text-gray-700 dark:border-zinc-600 dark:text-zinc-400 dark:hover:text-zinc-200'
                >
                    ?
                </button>
            </div>
            <AnimatePresence>
                {shown ? (
                    <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.15 }}
                        role='tooltip'
                        className='absolute top-8 left-0 z-20 w-full rounded-md border border-gray-200 bg-white p-3 text-left text-sm leading-relaxed font-normal text-black shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                    >
                        Some groups don&apos;t have many images. You might not
                        play as long, or have as many images to guess.
                    </motion.div>
                ) : null}
            </AnimatePresence>
        </div>
    )
}

export default function VisualGroupField({
    category,
    onChange,
}: {
    category: 'boy-group' | 'girl-group' | 'both'
    onChange?: (groups: string[]) => void
}) {
    const [open, setOpen] = useState(false)
    const [groups, setGroups] = useState<string[]>([])
    const [catalog, setCatalog] = useState<VisualGroup[]>([])
    const [loaded, setLoaded] = useState(false)
    const [failed, setFailed] = useState(false)
    const skippedCategory = useRef(true)
    const onChangeRef = useRef(onChange)
    onChangeRef.current = onChange

    useEffect(() => {
        const saved = loadVisualGroups()
        setGroups(saved)
        onChangeRef.current?.(saved)
    }, [])

    useEffect(() => {
        if (skippedCategory.current) {
            skippedCategory.current = false
            return
        }
        saveVisualGroups([])
        setGroups([])
        onChangeRef.current?.([])
    }, [category])

    useEffect(() => {
        if (!open || loaded) return
        let cancelled = false
        getVisualGroups()
            .then((rows) => {
                if (cancelled) return
                setCatalog(rows)
                setLoaded(true)
            })
            .catch(() => {
                if (cancelled) return
                setFailed(true)
                setLoaded(true)
            })
        return () => {
            cancelled = true
        }
    }, [open, loaded])

    const visible = catalog.filter((group) => {
        if (category === 'both') return true
        return group.category === category || group.category === 'mixed-group'
    })

    return (
        <div className='mb-4'>
            <GroupFilterInfo />
            <button
                type='button'
                onClick={() => setOpen(true)}
                aria-label={`Groups: ${formatGroupSelection(groups)}`}
                className='flex w-full cursor-pointer items-center justify-between border-2 border-gray-200 bg-white px-3 py-2 text-left font-medium transition-all hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
            >
                <span className='truncate'>{formatGroupSelection(groups)}</span>
            </button>
            <UnshuffledGroupFilterModal
                open={open}
                artists={
                    failed
                        ? []
                        : visible.map((group) => ({
                              name: group.name,
                              songCount: group.idolCount,
                          }))
                }
                selected={groups}
                description='Only play images from groups you know.'
                countNoun={['image', 'images']}
                emptyMessage={
                    failed ? 'Could not load the groups.' : 'Loading groups…'
                }
                onClose={() => setOpen(false)}
                onConfirm={(next) => {
                    const allowed = new Set(visible.map((group) => group.name))
                    const saved = next.filter((name) => allowed.has(name))
                    saveVisualGroups(saved)
                    setGroups(saved)
                    onChangeRef.current?.(saved)
                    setOpen(false)
                }}
            />
        </div>
    )
}
