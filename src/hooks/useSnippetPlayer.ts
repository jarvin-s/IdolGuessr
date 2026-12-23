'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ClipEngine, type PlaybackPosition } from '@/lib/audio/clipEngine'

const SLICES = 16
const DEFAULT_VOLUME = 0.25

export interface SnippetPlayerOptions {
    stopWhenHidden?: boolean
    onLoadError?: () => void
}

export function useSnippetPlayer(
    previewUrl: string | null,
    options?: SnippetPlayerOptions
) {
    const engineRef = useRef<ClipEngine | null>(null)
    const onLoadErrorRef = useRef(options?.onLoadError)
    onLoadErrorRef.current = options?.onLoadError

    const [playing, setPlaying] = useState(false)
    const [ready, setReady] = useState(false)
    const [activePiece, setActivePiece] = useState<number | null>(null)
    const [volume, setVolumeState] = useState(DEFAULT_VOLUME)

    const getEngine = useCallback(() => {
        if (!engineRef.current) {
            engineRef.current = new ClipEngine()
        }
        return engineRef.current
    }, [])

    const setVolume = useCallback(
        (value: number) => {
            const next = getEngine().setVolume(value)
            setVolumeState(next)
        },
        [getEngine]
    )

    const stop = useCallback(() => {
        engineRef.current?.stop()
        setPlaying(false)
        setActivePiece(null)
    }, [])

    useEffect(() => {
        if (!previewUrl) {
            setReady(false)
            return
        }
        let cancelled = false
        setReady(false)
        const engine = getEngine()
        void engine.preload(previewUrl).then((buffer) => {
            if (cancelled) return
            if (buffer) {
                setReady(true)
            } else {
                onLoadErrorRef.current?.()
            }
        })
        return () => {
            cancelled = true
            engine.stop()
            setPlaying(false)
            setActivePiece(null)
        }
    }, [previewUrl, getEngine])

    useEffect(() => {
        if (!options?.stopWhenHidden) return
        const onVisibility = () => {
            if (document.hidden) stop()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [options?.stopWhenHidden, stop])

    useEffect(() => {
        return () => {
            engineRef.current?.dispose()
            engineRef.current = null
        }
    }, [])

    const preload = useCallback(
        (url: string) => {
            if (!url) return
            void getEngine().preload(url)
        },
        [getEngine]
    )

    const position = useCallback((): PlaybackPosition | null => {
        return engineRef.current?.position() ?? null
    }, [])

    const playRange = useCallback(
        (startSec: number, durationSec: number, autoSkipSilence = true) => {
            if (!previewUrl) return
            getEngine().playRange(previewUrl, startSec, durationSec, {
                autoSkipSilence,
                onStart: () => setPlaying(true),
                onEnd: () => setPlaying(false),
                onError: () => onLoadErrorRef.current?.(),
            })
        },
        [previewUrl, getEngine]
    )

    const playSequence = useCallback(
        (pieces: number[]) => {
            if (!previewUrl || pieces.length === 0) return
            getEngine().playSequence(previewUrl, pieces, SLICES, {
                onStart: () => setPlaying(true),
                onPiece: (piece) => setActivePiece(piece),
                onEnd: () => {
                    setPlaying(false)
                    setActivePiece(null)
                },
                onError: () => onLoadErrorRef.current?.(),
            })
        },
        [previewUrl, getEngine]
    )

    const playSlice = useCallback(
        (piece: number) => playSequence([piece]),
        [playSequence]
    )

    const unlock = useCallback(async () => {
        await getEngine().unlock()
    }, [getEngine])

    return {
        playSlice,
        playSequence,
        playRange,
        preload,
        position,
        stop,
        unlock,
        playing,
        ready,
        activePiece,
        volume,
        setVolume,
    }
}
