const TIP_KEY = 'idol-guessr-input-tip'

export type InputTipState = {
    misses: number
    done: boolean
}

const EMPTY: InputTipState = { misses: 0, done: false }

export function loadInputTip(): InputTipState {
    if (typeof window === 'undefined') return EMPTY
    try {
        const raw = window.localStorage.getItem(TIP_KEY)
        const parsed: unknown = raw ? JSON.parse(raw) : null
        if (!parsed || typeof parsed !== 'object') return EMPTY
        const record = parsed as { misses?: unknown; done?: unknown }
        const misses =
            typeof record.misses === 'number' &&
            Number.isFinite(record.misses) &&
            record.misses > 0
                ? Math.floor(record.misses)
                : 0
        return { misses, done: record.done === true }
    } catch {
        return EMPTY
    }
}

export function saveInputTip(state: InputTipState): void {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(TIP_KEY, JSON.stringify(state))
}
