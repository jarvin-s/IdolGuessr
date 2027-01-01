const GROUPS_KEY = 'idol-guessr-visual-groups'

let rememberedGroups: string[] | null = null
// Set while a selection made on this page has not been bound to a round yet.
let unsentPick = false

// The server copy must not replace a selection the player just made.
export function rememberVisualGroups(groups: string[] | null): void {
    if (unsentPick) return
    rememberedGroups = groups
}

export function loadVisualGroups(): string[] {
    if (rememberedGroups !== null) return rememberedGroups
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
    rememberedGroups = groups
    unsentPick = true
    if (typeof window === 'undefined') return
    if (groups.length === 0) {
        localStorage.removeItem(GROUPS_KEY)
        return
    }
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

// Call once a round was bound with these groups. A newer pick stays unsent.
export function confirmVisualGroups(groups: string[]): void {
    if (rememberedGroups === groups) unsentPick = false
}
