'use client'

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import { preconnect } from 'react-dom'

const GRID = 4
const TILE_PIXELS = 16
const FALLBACK_FRAME_MS = 1000 / 15
const GIPHY_MEDIA = 'https://media.giphy.com'

type Draw = (video: HTMLVideoElement) => void

interface ClipValue {
    subscribe: (draw: Draw) => () => void
    active: boolean
}

const ClipContext = createContext<ClipValue | null>(null)

export function giphyMp4Url(id: string) {
    return `${GIPHY_MEDIA}/media/${id}/200w.mp4`
}

function paintPiece(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    piece: number
) {
    const width = video.videoWidth
    const height = video.videoHeight
    if (!width || !height) return false

    if (canvas.width !== TILE_PIXELS || canvas.height !== TILE_PIXELS) {
        canvas.width = TILE_PIXELS
        canvas.height = TILE_PIXELS
    }

    const context = canvas.getContext('2d')
    if (!context) return false

    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'low'

    const side = Math.min(width, height)
    const cell = side / GRID
    const column = piece % GRID
    const row = Math.floor(piece / GRID)
    context.drawImage(
        video,
        (width - side) / 2 + column * cell,
        (height - side) / 2 + row * cell,
        cell,
        cell,
        0,
        0,
        canvas.width,
        canvas.height
    )
    return true
}

export function GiphyClipProvider({
    src,
    suspended = false,
    children,
}: {
    src: string | null
    suspended?: boolean
    children: ReactNode
}) {
    const videoRef = useRef<HTMLVideoElement>(null)
    const suspendedRef = useRef(suspended)
    suspendedRef.current = suspended
    const drawers = useRef(new Set<Draw>())
    const [active, setActive] = useState(false)

    preconnect(GIPHY_MEDIA, { crossOrigin: 'anonymous' })

    const subscribe = useCallback((draw: Draw) => {
        drawers.current.add(draw)
        return () => {
            drawers.current.delete(draw)
        }
    }, [])

    useEffect(() => {
        setActive(false)
    }, [src])

    useEffect(() => {
        const video = videoRef.current
        if (!video || !src) return
        if (suspended || document.hidden) {
            video.pause()
            return
        }
        if (video.readyState >= 2) {
            video.muted = true
            void video.play().then(
                () => setActive(true),
                () => setActive(false)
            )
        }
    }, [suspended, src])

    useEffect(() => {
        if (!src) return

        function onVisibilityChange() {
            const video = videoRef.current
            if (!video) return
            if (document.hidden || suspendedRef.current) {
                video.pause()
                return
            }
            video.muted = true
            void video.play().then(
                () => setActive(true),
                () => setActive(false)
            )
        }

        document.addEventListener('visibilitychange', onVisibilityChange)
        return () =>
            document.removeEventListener('visibilitychange', onVisibilityChange)
    }, [src])

    useEffect(() => {
        if (!src || !active) return
        const video = videoRef.current
        if (!video) return

        const drawFrame = () => {
            const current = videoRef.current
            if (!current || current.readyState < 2 || document.hidden) return
            drawers.current.forEach((draw) => draw(current))
        }

        if (typeof video.requestVideoFrameCallback === 'function') {
            let handle = 0
            const tick = () => {
                drawFrame()
                const current = videoRef.current
                if (!current) return
                handle = current.requestVideoFrameCallback(tick)
            }
            handle = video.requestVideoFrameCallback(tick)
            return () => video.cancelVideoFrameCallback(handle)
        }

        let frame = 0
        let last = 0
        const tick = (now: number) => {
            if (now - last >= FALLBACK_FRAME_MS) {
                last = now
                drawFrame()
            }
            frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [src, active])

    const value = useMemo(() => ({ subscribe, active }), [subscribe, active])

    return (
        <ClipContext.Provider value={value}>
            {src ? (
                <video
                    ref={videoRef}
                    src={src}
                    muted
                    loop
                    playsInline
                    autoPlay
                    crossOrigin='anonymous'
                    preload='auto'
                    aria-hidden
                    className='pointer-events-none fixed top-0 -left-[9999px] h-80 w-80'
                    onLoadedData={() => {
                        const video = videoRef.current
                        if (!video || suspendedRef.current || document.hidden)
                            return
                        video.muted = true
                        void video.play().then(
                            () => setActive(true),
                            () => setActive(false)
                        )
                    }}
                    onError={() => setActive(false)}
                />
            ) : null}
            {children}
        </ClipContext.Provider>
    )
}

export function useGiphyClipActive() {
    return useContext(ClipContext)?.active ?? false
}

export function ClipTile({ piece }: { piece: number }) {
    const clip = useContext(ClipContext)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [painted, setPainted] = useState(false)

    useEffect(() => {
        if (!clip?.active) return
        const canvas = canvasRef.current
        if (!canvas) return
        let shown = false
        return clip.subscribe((video) => {
            if (!paintPiece(canvas, video, piece) || shown) return
            shown = true
            setPainted(true)
        })
    }, [clip, piece])

    if (!clip?.active) return null

    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            width={TILE_PIXELS}
            height={TILE_PIXELS}
            className={`pointer-events-none absolute inset-0 h-full w-full blur-sm ${
                painted ? '' : 'opacity-0'
            }`}
        />
    )
}
