const GROUPS_KEY = 'idol-guessr-visual-groups'

let rememberedGroups: string[] | null = null
let rememberedKnown = false
// Set while a selection made on this page has not been saved to the server yet.
let unsentPick = false

function parseGroupNames(value: unknown): string[] {
    if (!Array.isArray(value)) return []
    return value.filter((name): name is string => typeof name === 'string' && name.trim() !== '')
}

function readStoredGroups(): { known: boolean; groups: string[] } {
    if (typeof window === 'undefined') return { known: false, groups: [] }
    try {
        const raw = localStorage.getItem(GROUPS_KEY)
        if (raw == null) return { known: false, groups: [] }
        return { known: true, groups: parseGroupNames(JSON.parse(raw)) }
    } catch {
        return { known: false, groups: [] }
    }
}

function writeStoredGroups(groups: string[]): void {
    if (typeof window === 'undefined') return
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

// The server copy must not replace a selection the player just made.
export function rememberVisualGroups(groups: string[] | null): void {
    if (unsentPick) return
    if (groups === null) {
        rememberedGroups = null
        rememberedKnown = false
        return
    }
    rememberedGroups = groups
    rememberedKnown = true
    writeStoredGroups(groups)
}

export function visualGroupsKnown(): boolean {
    if (unsentPick || rememberedKnown) return true
    return readStoredGroups().known
}

export function loadVisualGroups(): string[] {
    if (rememberedGroups !== null) return rememberedGroups
    return readStoredGroups().groups
}

export function saveVisualGroups(groups: string[]): void {
    rememberedGroups = groups
    rememberedKnown = true
    unsentPick = true
    writeStoredGroups(groups)
}

export function visualGroupsRequest(): { groups: string[] | null; clear: boolean } {
    if (!visualGroupsKnown()) return { groups: null, clear: false }
    const groups = loadVisualGroups()
    if (groups.length === 0) return { groups: [], clear: true }
    return { groups, clear: false }
}

export function resolveVisualGroupsSync(
    server: string[] | null,
    local: string[],
    localKnown: boolean,
): { groups: string[]; known: boolean; pushLocal: boolean } {
    if (server && server.length > 0) {
        return { groups: server, known: true, pushLocal: false }
    }
    if (local.length > 0) {
        return { groups: local, known: true, pushLocal: true }
    }
    if (server) {
        return { groups: [], known: true, pushLocal: false }
    }
    return { groups: local, known: localKnown, pushLocal: false }
}

// Call once the current pick is stored on the server. A newer pick stays unsent.
export function confirmVisualGroups(groups: string[]): void {
    if (
        rememberedGroups !== null &&
        rememberedGroups.length === groups.length &&
        rememberedGroups.every((name, index) => name === groups[index])
    ) {
        unsentPick = false
    }
}
