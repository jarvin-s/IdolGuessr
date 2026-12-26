'use client'

import { motion } from 'motion/react'
import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'

export interface DropdownOption<T> {
    value: T
    label: string
    disabled?: boolean
    badge?: string
}

type DropdownProps<T> = {
    label: string
    options: DropdownOption<T>[]
    disabled?: boolean
    size?: 'md' | 'sm'
    hideLabel?: boolean
} & (
    | {
          multiple?: false
          value: T
          onChange: (value: T) => void
          summary?: never
      }
    | {
          multiple: true
          value: T[]
          onChange: (value: T[]) => void
          summary: string
      }
)

export default function Dropdown<T extends string | number>(
    props: DropdownProps<T>
) {
    const {
        label,
        options,
        disabled = false,
        size = 'md',
        hideLabel = false,
    } = props
    const compact = size === 'sm'
    const [open, setOpen] = useState(false)
    const [highlight, setHighlight] = useState(0)
    const [box, setBox] = useState<{
        top: number
        left: number
        width: number
    } | null>(null)
    const root = useRef<HTMLDivElement>(null)
    const buttonRef = useRef<HTMLButtonElement>(null)
    const listRef = useRef<HTMLUListElement>(null)
    const listId = useId()

    useLayoutEffect(() => {
        if (!open) return
        const place = () => {
            const rect = buttonRef.current?.getBoundingClientRect()
            if (!rect) return
            const width = compact ? Math.max(rect.width, 148) : rect.width
            const left = compact
                ? Math.min(
                      rect.left,
                      Math.max(8, window.innerWidth - width - 8)
                  )
                : rect.left
            setBox({ top: rect.bottom + 4, left, width })
        }
        place()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        return () => {
            window.removeEventListener('resize', place)
            window.removeEventListener('scroll', place, true)
        }
    }, [open, compact])

    useEffect(() => {
        if (!open) return
        const close = (event: MouseEvent) => {
            const target = event.target as Node
            if (
                root.current?.contains(target) ||
                listRef.current?.contains(target)
            )
                return
            setOpen(false)
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false)
        }
        window.addEventListener('mousedown', close)
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('mousedown', close)
            window.removeEventListener('keydown', onKey)
        }
    }, [open])

    useEffect(() => {
        if (!open) return
        document
            .getElementById(`${listId}-option-${highlight}`)
            ?.scrollIntoView({ block: 'nearest' })
    }, [open, highlight, listId])

    const isSelected = (value: T) =>
        props.multiple ? props.value.includes(value) : props.value === value

    const shown = props.multiple
        ? props.summary
        : (options.find((option) => option.value === props.value)?.label ?? '')

    const pick = (value: T) => {
        if (props.multiple) {
            const has = props.value.includes(value)
            if (has && props.value.length === 1) return
            props.onChange(
                has
                    ? props.value.filter((item) => item !== value)
                    : [...props.value, value]
            )
            return
        }
        props.onChange(value)
        setOpen(false)
    }

    const initialHighlight = () => {
        const selected = options.findIndex(
            (option) => isSelected(option.value) && !option.disabled
        )
        if (selected >= 0) return selected
        const enabled = options.findIndex((option) => !option.disabled)
        return enabled >= 0 ? enabled : 0
    }

    const moveHighlight = (direction: 1 | -1) => {
        setHighlight((current) => {
            const total = options.length
            if (total === 0) return 0
            for (let step = 1; step <= total; step += 1) {
                const index = (current + direction * step + total) % total
                if (!options[index]?.disabled) return index
            }
            return current
        })
    }

    const onTriggerKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (disabled) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!open) {
                setHighlight(initialHighlight())
                setOpen(true)
                return
            }
            moveHighlight(event.key === 'ArrowDown' ? 1 : -1)
            return
        }
        if (!open || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        const option = options[highlight]
        if (!option || option.disabled) return
        pick(option.value)
    }

    const onOptionKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        event.preventDefault()
        const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(
            'button:not(:disabled)'
        )
        if (!buttons || buttons.length === 0) return
        const items = Array.from(buttons)
        const index = items.indexOf(event.currentTarget)
        const next =
            event.key === 'ArrowDown'
                ? items[(index + 1) % items.length]
                : items[(index - 1 + items.length) % items.length]
        next?.focus()
    }

    return (
        <div
            ref={root}
            className={
                compact ? 'relative inline-block max-w-full' : 'relative'
            }
        >
            {hideLabel ? null : (
                <p
                    className={`mb-1 text-sm font-medium ${
                        disabled
                            ? 'text-gray-400 dark:text-zinc-500'
                            : 'text-gray-700 dark:text-zinc-300'
                    }`}
                >
                    {label}
                </p>
            )}
            <button
                ref={buttonRef}
                type='button'
                disabled={disabled}
                role='combobox'
                aria-haspopup='listbox'
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={
                    open ? `${listId}-option-${highlight}` : undefined
                }
                aria-label={hideLabel ? `${label}, ${shown}` : undefined}
                onClick={() => {
                    if (!open) setHighlight(initialHighlight())
                    setOpen((current) => !current)
                }}
                onKeyDown={onTriggerKey}
                className={
                    compact
                        ? 'inline-flex h-10 max-w-full cursor-pointer items-center justify-between gap-2 rounded-full border border-gray-200 bg-white px-3 text-left text-sm font-medium transition-colors hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500 dark:disabled:hover:border-zinc-700'
                        : 'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border-2 border-gray-200 bg-white px-3 py-2 text-left text-sm font-medium transition-colors hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-gray-200 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500 dark:disabled:hover:border-zinc-700'
                }
            >
                <span className='truncate'>{shown}</span>
                <motion.svg
                    animate={{ rotate: open ? 180 : 0 }}
                    transition={{ duration: 0.15 }}
                    className='h-4 w-4 shrink-0 text-gray-500 dark:text-zinc-400'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                >
                    <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M6 9l6 6 6-6'
                    />
                </motion.svg>
            </button>
            {open && box && typeof document !== 'undefined'
                ? createPortal(
                      <motion.ul
                          ref={listRef}
                          id={listId}
                          role='listbox'
                          aria-multiselectable={props.multiple || undefined}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.12 }}
                          style={{
                              top: box.top,
                              left: box.left,
                              width: box.width,
                          }}
                          className='fixed z-[700] max-h-60 overflow-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900'
                      >
                          {options.map((option, index) => {
                              const selected = isSelected(option.value)
                              const active = index === highlight
                              return (
                                  <li
                                      key={String(option.value)}
                                      id={`${listId}-option-${index}`}
                                      role='option'
                                      aria-selected={selected}
                                      aria-disabled={option.disabled}
                                  >
                                      <button
                                          type='button'
                                          disabled={option.disabled}
                                          onClick={() => pick(option.value)}
                                          onKeyDown={onOptionKey}
                                          className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                              selected
                                                  ? 'bg-pink-50 font-semibold text-pink-600 dark:bg-pink-500/10 dark:text-pink-400'
                                                  : active
                                                    ? 'bg-gray-100 dark:bg-zinc-800'
                                                    : 'hover:bg-gray-100 dark:hover:bg-zinc-800'
                                          }`}
                                      >
                                          {props.multiple ? (
                                              <span
                                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${
                                                      selected
                                                          ? 'border-pink-500 bg-pink-500'
                                                          : 'border-gray-300 dark:border-zinc-600'
                                                  }`}
                                              >
                                                  {selected ? (
                                                      <svg
                                                          className='h-3 w-3 text-white'
                                                          fill='none'
                                                          stroke='currentColor'
                                                          viewBox='0 0 24 24'
                                                      >
                                                          <path
                                                              strokeLinecap='round'
                                                              strokeLinejoin='round'
                                                              strokeWidth={3}
                                                              d='M5 13l4 4L19 7'
                                                          />
                                                      </svg>
                                                  ) : null}
                                              </span>
                                          ) : null}
                                          <span className='flex-1'>
                                              {option.label}
                                          </span>
                                          {option.badge ? (
                                              <span className='rounded-full bg-zinc-200 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-zinc-700 uppercase dark:bg-zinc-700 dark:text-zinc-100'>
                                                  {option.badge}
                                              </span>
                                          ) : null}
                                      </button>
                                  </li>
                              )
                          })}
                      </motion.ul>,
                      document.body
                  )
                : null}
        </div>
    )
}
