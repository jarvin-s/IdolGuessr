const SEEN_KEY = 'idol-guessr-surveys-seen'

function readIds(): string[] {
    if (typeof window === 'undefined') return []
    try {
        const raw = window.localStorage.getItem(SEEN_KEY)
        const parsed: unknown = raw ? JSON.parse(raw) : []
        if (!Array.isArray(parsed)) return []
        return parsed.filter((id): id is string => typeof id === 'string')
    } catch {
        return []
    }
}

export function hasSeenSurvey(id: string): boolean {
    return readIds().includes(id)
}

export function markSurveySeen(id: string): void {
    if (typeof window === 'undefined') return
    const ids = readIds()
    if (ids.includes(id)) return
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...ids, id]))
}
