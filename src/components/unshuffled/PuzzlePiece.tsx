'use client'

import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import {
    animate,
    motion,
    useMotionValue,
    useReducedMotion,
} from 'motion/react'
import FeedbackIcon from '@/components/theme/FeedbackIcon'
import { useColorblind } from '@/components/theme/ColorblindProvider'
import { ClipTile } from '@/components/unshuffled/GiphyClip'
import { isLockedSlot } from '@/hooks/useUnshuffledGame'
import { feedbackPalette } from '@/lib/feedbackPalette'

const DRAG_THRESHOLD = 5
const BLUR_BLEED = 0.35
const PIECE_RADIUS = '0.75rem'
const RETURN_SPRING = { type: 'spring' as const, stiffness: 380, damping: 28 }
const LIFT_SPRING = { type: 'spring' as const, stiffness: 480, damping: 28 }

function roundedClip(rounded: boolean): CSSProperties | undefined {
    if (!rounded) return undefined
    const clip = `inset(0 round ${PIECE_RADIUS})`
    return { borderRadius: PIECE_RADIUS, clipPath: clip, WebkitClipPath: clip }
}

export function pieceBackground(
    piece: number,
    artworkUrl: string,
    bleed = 0
): CSSProperties {
    const col = piece % 4
    const row = Math.floor(piece / 4)
    const scale = 1 + bleed * 2
    const size = 400 / scale
    const x = ((bleed - col) / (scale - 4)) * 100
    const y = ((bleed - row) / (scale - 4)) * 100
    return {
        backgroundImage: `url("${artworkUrl}")`,
        backgroundSize: `${size}% ${size}%`,
        backgroundPosition: `${x}% ${y}%`,
        backgroundRepeat: 'no-repeat',
    }
}

const WAVE_LEVELS = [
    2, 3, 4, 6, 10, 7, 15, 9, 18, 11, 16, 8, 13, 5, 3, 2,
]

function AudioVisualizer() {
    const reduce = useReducedMotion()

    return (
        <span
            aria-hidden
            className='pointer-events-none absolute inset-x-[12%] bottom-[10%] z-10 flex h-[34%] items-end justify-center gap-px'
        >
            {WAVE_LEVELS.map((level, index) => {
                const peak = level / 18
                return (
                    <motion.span
                        key={index}
                        className='min-w-0 flex-1 origin-bottom rounded-full bg-white [filter:drop-shadow(0_0_1px_rgba(0,0,0,0.85))]'
                        style={{ height: '100%' }}
                        animate={{
                            scaleY: reduce
                                ? peak
                                : [
                                      peak * 0.32,
                                      peak,
                                      peak * 0.48,
                                      peak * 0.82,
                                      peak * 0.32,
                                  ],
                        }}
                        transition={
                            reduce
                                ? { duration: 0 }
                                : {
                                      duration: 2.5,
                                      repeat: Infinity,
                                      ease: 'easeInOut',
                                      delay: (index % 5) * 0.08,
                                  }
                        }
                    />
                )
            })}
        </span>
    )
}

function BlurredArtwork({
    piece,
    artworkUrl,
}: {
    piece: number
    artworkUrl: string
}) {
    const bleed = `${BLUR_BLEED * 100}%`
    return (
        <span
            aria-hidden
            className='pointer-events-none absolute blur-xl'
            style={{
                top: `-${bleed}`,
                right: `-${bleed}`,
                bottom: `-${bleed}`,
                left: `-${bleed}`,
                ...pieceBackground(piece, artworkUrl, BLUR_BLEED),
            }}
        />
    )
}

interface PuzzlePieceProps {
    piece: number
    artworkUrl: string
    locked?: boolean
    correct?: boolean
    active?: boolean
    onBoard?: boolean
    byEar?: boolean
    className?: string
    onTap: (piece: number) => void
    onDragMove: (slot: number | null) => void
    onDragEnd: (piece: number, slot: number | null) => void
}

interface SlotRect {
    slot: number
    left: number
    top: number
    right: number
    bottom: number
}

function readSlotRects(): SlotRect[] {
    return Array.from(document.querySelectorAll('[data-slot]')).flatMap(
        (element) => {
            const value = Number(element.getAttribute('data-slot'))
            if (!Number.isInteger(value)) return []
            const rect = element.getBoundingClientRect()
            return [
                {
                    slot: value,
                    left: rect.left,
                    top: rect.top,
                    right: rect.right,
                    bottom: rect.bottom,
                },
            ]
        }
    )
}

function slotAtPoint(x: number, y: number, slots: SlotRect[]) {
    for (const slot of slots) {
        if (
            x >= slot.left &&
            x <= slot.right &&
            y >= slot.top &&
            y <= slot.bottom
        ) {
            return slot.slot
        }
    }
    return null
}

function readBoardRect(): DOMRect | null {
    const board = document.querySelector('[data-puzzle-board]')
    return board ? board.getBoundingClientRect() : null
}

function pointInBoard(x: number, y: number, rect: DOMRect | null) {
    if (!rect) return false
    return (
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom
    )
}

export default function PuzzlePiece({
    piece,
    artworkUrl,
    locked = false,
    correct = false,
    active = false,
    onBoard = false,
    byEar = false,
    className = '',
    onTap,
    onDragMove,
    onDragEnd,
}: PuzzlePieceProps) {
    const { colorblind } = useColorblind()
    const reduceMotion = useReducedMotion()
    const ring = feedbackPalette(colorblind).ring
    const origin = useRef({ x: 0, y: 0 })
    const originRect = useRef<DOMRect | null>(null)
    const dragging = useRef(false)
    const moved = useRef(false)
    const hoverSlot = useRef<number | null>(null)
    const slotRects = useRef<SlotRect[]>([])
    const boardRect = useRef<DOMRect | null>(null)
    const cleanup = useRef<(() => void) | null>(null)
    const settleId = useRef(0)
    const dropAnims = useRef<ReturnType<typeof animate>[]>([])
    const ghostX = useMotionValue(0)
    const ghostY = useMotionValue(0)
    const [ghostSize, setGhostSize] = useState<number | null>(null)
    const [returning, setReturning] = useState(false)

    useEffect(
        () => () => {
            cleanup.current?.()
            dropAnims.current.forEach((control) => control.stop())
        },
        []
    )

    function stopDropAnims() {
        dropAnims.current.forEach((control) => control.stop())
        dropAnims.current = []
    }

    function hideGhost() {
        setGhostSize(null)
        setReturning(false)
        hoverSlot.current = null
        slotRects.current = []
        boardRect.current = null
    }

    async function returnGhost(x: number, y: number) {
        if (reduceMotion) return
        setReturning(true)
        stopDropAnims()
        const xAnim = animate(ghostX, x, RETURN_SPRING)
        const yAnim = animate(ghostY, y, RETURN_SPRING)
        dropAnims.current = [xAnim, yAnim]
        await Promise.all([xAnim, yAnim])
        dropAnims.current = []
    }

    function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0) return
        // A text selection lets the browser start a native drag (no-drop cursor) and cancel ours
        event.preventDefault()
        window.getSelection()?.removeAllRanges()
        cleanup.current?.()
        settleId.current += 1
        stopDropAnims()
        hideGhost()

        const target = event.currentTarget
        origin.current = { x: event.clientX, y: event.clientY }
        originRect.current = target.getBoundingClientRect()
        dragging.current = false
        moved.current = false
        hoverSlot.current = null

        const move = (ev: globalThis.PointerEvent) => {
            const distance = Math.hypot(
                ev.clientX - origin.current.x,
                ev.clientY - origin.current.y
            )
            if (distance >= DRAG_THRESHOLD) moved.current = true
            if (!moved.current || locked) return
            if (!dragging.current) {
                dragging.current = true
                slotRects.current = readSlotRects()
                boardRect.current = readBoardRect()
                setGhostSize(target.offsetWidth)
            }
            ghostX.set(ev.clientX)
            ghostY.set(ev.clientY)
            const nextSlot = slotAtPoint(
                ev.clientX,
                ev.clientY,
                slotRects.current
            )
            if (nextSlot === hoverSlot.current) return
            hoverSlot.current = nextSlot
            onDragMove(nextSlot)
        }
        const detach = () => {
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', finish)
            window.removeEventListener('pointercancel', cancel)
            cleanup.current = null
        }
        const cancel = () => {
            detach()
            dragging.current = false
            moved.current = false
            hideGhost()
            onDragMove(null)
        }
        const finish = (ev: globalThis.PointerEvent) => {
            detach()
            const wasDragging = dragging.current
            const didMove = moved.current
            dragging.current = false
            moved.current = false
            onDragMove(null)
            if (!didMove) {
                hideGhost()
                onTap(piece)
                return
            }
            if (!wasDragging) {
                hideGhost()
                return
            }
            const dropSlot = slotAtPoint(
                ev.clientX,
                ev.clientY,
                slotRects.current
            )
            const targetSlot =
                dropSlot !== null && !isLockedSlot(dropSlot) ? dropSlot : null
            if (targetSlot !== null) {
                hideGhost()
                onDragEnd(piece, dropSlot)
                return
            }
            if (
                onBoard &&
                !pointInBoard(ev.clientX, ev.clientY, boardRect.current)
            ) {
                hideGhost()
                onDragEnd(piece, null)
                return
            }
            const rect = originRect.current ?? target.getBoundingClientRect()
            const id = settleId.current
            void (async () => {
                await returnGhost(
                    rect.left + rect.width / 2,
                    rect.top + rect.height / 2
                )
                if (settleId.current !== id) return
                hideGhost()
            })()
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', finish)
        window.addEventListener('pointercancel', cancel)
        cleanup.current = cancel
    }

    return (
        <>
            <button
                type='button'
                aria-label={`Song piece ${piece + 1}`}
                className={`relative touch-none overflow-hidden bg-zinc-200 select-none dark:bg-zinc-700 ${
                    onBoard
                        ? ''
                        : 'transition-transform duration-100 ease-in-out hover:scale-105'
                } ${
                    locked
                        ? 'cursor-default'
                        : 'cursor-grab active:cursor-grabbing'
                } ${
                    active
                        ? 'border-2 border-white'
                        : correct
                          ? `border-2 ${ring}`
                          : ''
                } ${ghostSize !== null ? 'opacity-40' : ''} ${className}`}
                draggable={false}
                onDragStart={(event) => event.preventDefault()}
                onPointerDown={onPointerDown}
            >
                <span
                    aria-hidden
                    className='pointer-events-none absolute inset-0 overflow-hidden'
                    style={roundedClip(!onBoard)}
                >
                    {byEar ? (
                        <span className='absolute inset-0 bg-pink-300' />
                    ) : (
                        <>
                            <BlurredArtwork
                                piece={piece}
                                artworkUrl={artworkUrl}
                            />
                            <ClipTile piece={piece} />
                        </>
                    )}
                </span>
                {active && <AudioVisualizer />}
                {correct && !active && (
                    <span className='pointer-events-none absolute top-1 left-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-white/90 text-zinc-900'>
                        <FeedbackIcon mark='correct' className='h-3 w-3' />
                    </span>
                )}
                {locked && (
                    <span
                        aria-hidden
                        className='pointer-events-none absolute top-1 right-1 z-10 h-4 w-4 bg-black mask-contain mask-center mask-no-repeat [filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)] dark:bg-white dark:[filter:drop-shadow(0_0_1px_#000)_drop-shadow(0_0_1px_#000)]'
                        style={{
                            maskImage: 'url(/icons/lock.svg)',
                            WebkitMaskImage: 'url(/icons/lock.svg)',
                        }}
                    />
                )}
            </button>
            {ghostSize !== null &&
                createPortal(
                    <motion.div
                        className='pointer-events-none fixed top-0 left-0 z-[600]'
                        style={{
                            x: ghostX,
                            y: ghostY,
                            width: ghostSize,
                            height: ghostSize,
                            translateX: '-50%',
                            translateY: '-50%',
                        }}
                    >
                        <motion.div
                            className='h-full w-full overflow-hidden shadow-xl'
                            style={roundedClip(true)}
                            initial={reduceMotion ? false : { scale: 1 }}
                            animate={{
                                scale: reduceMotion || returning ? 1 : 1.08,
                            }}
                            transition={
                                reduceMotion ? { duration: 0 } : LIFT_SPRING
                            }
                        >
                            {byEar ? (
                                <span className='absolute inset-0 bg-pink-300' />
                            ) : (
                                <>
                                    <BlurredArtwork
                                        piece={piece}
                                        artworkUrl={artworkUrl}
                                    />
                                    <ClipTile piece={piece} />
                                </>
                            )}
                        </motion.div>
                    </motion.div>,
                    document.body
                )}
        </>
    )
}
