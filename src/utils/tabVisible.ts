const SETTLE_MS = 150

// Returning to a tab can fire visibilitychange and pageshow together, so both
// are folded into one call.
export function subscribeTabVisible(onVisible: () => void) {
    let timer: number | null = null
    const schedule = () => {
        if (timer != null) window.clearTimeout(timer)
        timer = window.setTimeout(() => {
            timer = null
            onVisible()
        }, SETTLE_MS)
    }
    const onVisibility = () => {
        if (document.visibilityState === 'visible') schedule()
    }
    const onPageShow = (event: PageTransitionEvent) => {
        if (event.persisted) schedule()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
        if (timer != null) window.clearTimeout(timer)
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('pageshow', onPageShow)
    }
}
