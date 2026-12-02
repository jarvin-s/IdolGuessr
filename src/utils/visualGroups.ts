const GROUPS_KEY = 'idol-guessr-visual-groups'

export function loadVisualGroups(): string[] {
    if (typeof window === 'undefined') return []
    try {
        const parsed = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '[]')
        return Array.isArray(parsed)
            ? parsed.filter((name): name is string => typeof name === 'string' && name.trim() !== '')
            : []
    } catch {
        return []
    }
}

export function saveVisualGroups(groups: string[]): void {
    if (typeof window === 'undefined') return
    if (groups.length === 0) {
        localStorage.removeItem(GROUPS_KEY)
        return
    }
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}
