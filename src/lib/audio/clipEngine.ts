const START_DELAY = 0.05
const SHORT_FADE = 0.004
const DEFAULT_FADE = 0.006
const MAX_CACHE_ENTRIES = 3
const MAX_GAIN = 0.4
const SILENCE_THRESHOLD = 0.015
const MIN_REMAINING_SEC = 15

type AudioContextConstructor = typeof AudioContext

function createAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const Ctor: AudioContextConstructor | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextConstructor })
            .webkitAudioContext
    return Ctor ? new Ctor() : null
}

function enableIosPlaybackSession(): void {
    if (typeof navigator === 'undefined') return
    const nav = navigator as Navigator & {
        audioSession?: { type: string }
    }
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
        try {
            nav.audioSession.type = 'playback'
        } catch {
            // Ignore browsers that reject setting audioSession.type.
        }
    }
}

export function detectLeadingSilence(buffer: AudioBuffer): number {
    const channel = buffer.getChannelData(0)
    const sampleRate = buffer.sampleRate
    const maxSkipSamples = Math.max(
        0,
        Math.floor((buffer.duration - MIN_REMAINING_SEC) * sampleRate)
    )
    for (let i = 0; i < maxSkipSamples; i += 64) {
        if (Math.abs(channel[i]) > SILENCE_THRESHOLD) {
            return i / sampleRate
        }
    }
    return 0
}

function runsOf(pieces: number[]): number[][] {
    const runs: number[][] = []
    for (const piece of pieces) {
        const last = runs[runs.length - 1]
        if (last && last[last.length - 1] + 1 === piece) last.push(piece)
        else runs.push([piece])
    }
    return runs
}

export interface PlaybackPosition {
    elapsed: number
    duration: number
}

export class ClipEngine {
    private context: AudioContext | null = null
    private master: GainNode | null = null
    private cache = new Map<string, Promise<AudioBuffer | null>>()
    private sources: AudioBufferSourceNode[] = []
    private timers: number[] = []
    private generation = 0
    private volume = 0.25
    private activeStartAt: number | null = null
    private activeDuration = 0

    private getContext(): AudioContext | null {
        if (this.context) return this.context
        const context = createAudioContext()
        if (!context) return null
        const master = context.createGain()
        master.gain.value = this.volume * MAX_GAIN
        master.connect(context.destination)
        this.context = context
        this.master = master
        enableIosPlaybackSession()
        return context
    }

    setVolume(value: number): number {
        const next = Math.min(1, Math.max(0, value))
        this.volume = next
        if (this.master) this.master.gain.value = next * MAX_GAIN
        return next
    }

    getVolume(): number {
        return this.volume
    }

    async unlock(): Promise<void> {
        enableIosPlaybackSession()
        const context = this.getContext()
        if (!context) return
        try {
            await context.resume()
        } catch {
            // Playback starts on the next tap if the browser still blocks it.
        }
    }

    preload(url: string): Promise<AudioBuffer | null> {
        const existing = this.cache.get(url)
        if (existing) {
            // Refresh LRU order
            this.cache.delete(url)
            this.cache.set(url, existing)
            return existing
        }

        const context = this.getContext()
        if (!context) return Promise.resolve(null)

        const pending = fetch(url)
            .then((response) => {
                if (!response.ok) throw new Error('Could not load the preview')
                return response.arrayBuffer()
            })
            .then((data) => context.decodeAudioData(data))
            .catch((error: unknown) => {
                console.error(error)
                this.cache.delete(url)
                return null
            })

        this.cache.set(url, pending)
        while (this.cache.size > MAX_CACHE_ENTRIES) {
            const oldestKey = this.cache.keys().next().value
            if (oldestKey !== undefined) this.cache.delete(oldestKey)
            else break
        }
        return pending
    }

    private silence(): void {
        for (const timer of this.timers) window.clearTimeout(timer)
        this.timers = []
        for (const source of this.sources) {
            try {
                source.stop()
            } catch {
                // Already stopped.
            }
            source.disconnect()
        }
        this.sources = []
        this.activeStartAt = null
        this.activeDuration = 0
    }

    stop(): void {
        this.generation += 1
        this.silence()
    }

    position(): PlaybackPosition | null {
        if (!this.context || this.activeStartAt === null || this.activeDuration <= 0) {
            return null
        }
        const elapsed = this.context.currentTime - this.activeStartAt
        if (elapsed < 0) return { elapsed: 0, duration: this.activeDuration }
        if (elapsed >= this.activeDuration) {
            return { elapsed: this.activeDuration, duration: this.activeDuration }
        }
        return { elapsed, duration: this.activeDuration }
    }

    playRange(
        url: string,
        startSec: number,
        durationSec: number,
        callbacks?: {
            autoSkipSilence?: boolean
            onStart?: () => void
            onEnd?: () => void
            onError?: () => void
        }
    ): void {
        const context = this.getContext()
        const master = this.master
        if (!context || !master || durationSec <= 0) return

        const token = ++this.generation
        this.silence()
        enableIosPlaybackSession()
        void context.resume()
        callbacks?.onStart?.()

        const pending = this.preload(url)
        void (async () => {
            const buffer = await pending
            if (this.generation !== token) return
            if (!buffer) {
                callbacks?.onError?.()
                callbacks?.onEnd?.()
                return
            }

            const baseStart =
                startSec <= 0 && callbacks?.autoSkipSilence
                    ? detectLeadingSilence(buffer)
                    : Math.max(0, startSec)

            const maxStart = Math.max(0, buffer.duration - 0.1)
            const clampedStart = Math.min(baseStart, maxStart)
            const length = Math.min(
                durationSec,
                Math.max(0.05, buffer.duration - clampedStart)
            )
            const fade = Math.min(
                length / 4,
                length <= 0.25 ? SHORT_FADE : DEFAULT_FADE
            )

            const startAt = context.currentTime + START_DELAY
            const gain = context.createGain()
            gain.connect(master)
            gain.gain.setValueAtTime(0, startAt)
            gain.gain.linearRampToValueAtTime(1, startAt + fade)
            gain.gain.setValueAtTime(1, startAt + length - fade)
            gain.gain.linearRampToValueAtTime(0, startAt + length)

            const source = context.createBufferSource()
            source.buffer = buffer
            source.connect(gain)
            source.onended = () => gain.disconnect()
            source.start(startAt, clampedStart, length)
            this.sources.push(source)

            this.activeStartAt = startAt
            this.activeDuration = length

            this.timers.push(
                window.setTimeout(
                    () => {
                        if (this.generation !== token) return
                        this.sources = []
                        this.timers = []
                        this.activeStartAt = null
                        this.activeDuration = 0
                        callbacks?.onEnd?.()
                    },
                    Math.max(0, (startAt + length - context.currentTime) * 1000)
                )
            )
        })()
    }

    playSequence(
        url: string,
        pieces: number[],
        slices: number,
        callbacks?: {
            onStart?: () => void
            onPiece?: (piece: number) => void
            onEnd?: () => void
            onError?: () => void
        }
    ): void {
        const context = this.getContext()
        const master = this.master
        if (!context || !master || pieces.length === 0) return

        const token = ++this.generation
        this.silence()
        enableIosPlaybackSession()
        void context.resume()
        callbacks?.onStart?.()
        callbacks?.onPiece?.(pieces[0])

        const pending = this.preload(url)
        void (async () => {
            const buffer = await pending
            if (this.generation !== token) return
            if (!buffer) {
                callbacks?.onError?.()
                callbacks?.onEnd?.()
                return
            }

            const slice = buffer.duration / slices
            const startAt = context.currentTime + START_DELAY
            let at = startAt

            for (const run of runsOf(pieces)) {
                const length = run.length * slice
                const gain = context.createGain()
                gain.connect(master)
                gain.gain.setValueAtTime(0, at)
                gain.gain.linearRampToValueAtTime(1, at + DEFAULT_FADE)
                gain.gain.setValueAtTime(1, at + length - DEFAULT_FADE)
                gain.gain.linearRampToValueAtTime(0, at + length)

                const source = context.createBufferSource()
                source.buffer = buffer
                source.connect(gain)
                source.onended = () => gain.disconnect()
                source.start(at, run[0] * slice, length)
                this.sources.push(source)

                run.forEach((piece, index) => {
                    const delay = (at + index * slice - context.currentTime) * 1000
                    this.timers.push(
                        window.setTimeout(() => {
                            if (this.generation === token) {
                                callbacks?.onPiece?.(piece)
                            }
                        }, Math.max(0, delay))
                    )
                })
                at += length
            }

            this.activeStartAt = startAt
            this.activeDuration = at - startAt

            this.timers.push(
                window.setTimeout(
                    () => {
                        if (this.generation !== token) return
                        this.sources = []
                        this.timers = []
                        this.activeStartAt = null
                        this.activeDuration = 0
                        callbacks?.onEnd?.()
                    },
                    Math.max(0, (at - context.currentTime) * 1000)
                )
            )
        })()
    }

    dispose(): void {
        this.stop()
        this.cache.clear()
        void this.context?.close()
        this.context = null
        this.master = null
    }
}
