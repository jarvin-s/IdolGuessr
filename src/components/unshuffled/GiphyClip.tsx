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

const GRID = 4

type Draw = (video: HTMLVideoElement) => void

interface ClipValue {
    subscribe: (draw: Draw) => () => void
    active: boolean
}

const ClipContext = createContext<ClipValue | null>(null)

export function giphyMp4Url(id: string) {
    return `https://media.giphy.com/media/${id}/giphy.mp4`
}

function paintPiece(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    piece: number
) {
    const width = video.videoWidth
    const height = video.videoHeight
    const box = canvas.clientWidth
    if (!width || !height || box < 1) return false

    const pixels = Math.max(
        1,
        Math.round(box * Math.min(window.devicePixelRatio || 1, 2))
    )
    if (canvas.width !== pixels || canvas.height !== pixels) {
        canvas.width = pixels
        canvas.height = pixels
    }

    const context = canvas.getContext('2d')
    if (!context) return false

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
        if (suspended) {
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
        if (!src || !active) return
        let frame = 0
        const tick = () => {
            const video = videoRef.current
            if (video && video.readyState >= 2 && !document.hidden) {
                drawers.current.forEach((draw) => draw(video))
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
                        if (!video || suspendedRef.current) return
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
            className={`pointer-events-none absolute inset-0 h-full w-full blur-xl ${
                painted ? '' : 'opacity-0'
            }`}
        />
    )
}
