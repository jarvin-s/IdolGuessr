'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { searchEncoreCatalog, type EncoreCatalogItem } from '@/lib/encoreSearch'

export interface EncoreSearchInputProps {
    catalog: EncoreCatalogItem[]
    excludedIds: ReadonlySet<number>
    disabled?: boolean
    submitting?: boolean
    onSubmit: (song: EncoreCatalogItem) => void
}

export default function EncoreSearchInput({
    catalog,
    excludedIds,
    disabled = false,
    submitting = false,
    onSubmit,
}: EncoreSearchInputProps) {
    const [query, setQuery] = useState('')
    const [open, setOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(0)
    const containerRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    const matches = useMemo(
        () => searchEncoreCatalog(catalog, query, excludedIds, 8),
        [catalog, query, excludedIds]
    )

    useEffect(() => {
        setActiveIndex(0)
    }, [query])

    useEffect(() => {
        const handleOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false)
            }
        }
        document.addEventListener('mousedown', handleOutside)
        return () => document.removeEventListener('mousedown', handleOutside)
    }, [])

    function pick(item: EncoreCatalogItem) {
        if (disabled || submitting) return
        setQuery('')
        setOpen(false)
        setActiveIndex(0)
        onSubmit(item)
    }

    function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (!open || matches.length === 0) {
            if (event.key === 'ArrowDown' && matches.length > 0) {
                setOpen(true)
            }
            return
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActiveIndex((prev) => (prev + 1) % matches.length)
        } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActiveIndex(
                (prev) => (prev - 1 + matches.length) % matches.length
            )
        } else if (event.key === 'Enter') {
            event.preventDefault()
            const chosen = matches[activeIndex]
            if (chosen) pick(chosen)
        } else if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
        }
    }

    const showDropdown = open && query.trim().length > 0 && !disabled

    return (
        <div ref={containerRef} className='relative w-full'>
            <input
                ref={inputRef}
                type='text'
                value={query}
                disabled={disabled || submitting}
                onFocus={() => setOpen(true)}
                onChange={(event) => {
                    setQuery(event.target.value)
                    setOpen(true)
                }}
                onKeyDown={handleKeyDown}
                placeholder='Search song title or artist…'
                autoComplete='off'
                aria-label='Search for a K-pop song'
                aria-expanded={showDropdown}
                aria-controls='encore-search-listbox'
                aria-autocomplete='list'
                role='combobox'
                className='w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-base font-medium transition-colors outline-none focus:border-pink-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-pink-500'
            />

            <AnimatePresence>
                {showDropdown && (
                    <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.14 }}
                        id='encore-search-listbox'
                        role='listbox'
                        className='absolute right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900'
                    >
                        {matches.length === 0 ? (
                            <p className='px-4 py-3 text-sm text-gray-500 dark:text-zinc-400'>
                                No matching songs found.
                            </p>
                        ) : (
                            matches.map((item, idx) => {
                                const isActive = idx === activeIndex
                                return (
                                    <button
                                        key={item.id}
                                        type='button'
                                        role='option'
                                        aria-selected={isActive}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        onMouseDown={(event) => {
                                            event.preventDefault()
                                            pick(item)
                                        }}
                                        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-left text-sm transition-colors ${
                                            isActive
                                                ? 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300'
                                                : 'text-gray-900 hover:bg-gray-50 dark:text-zinc-100 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        <span className='truncate font-semibold'>
                                            {item.title}
                                            <span className='font-normal text-gray-500 dark:text-zinc-400'>
                                                {' '}
                                                - {item.artist_name}
                                            </span>
                                        </span>
                                    </button>
                                )
                            })
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
