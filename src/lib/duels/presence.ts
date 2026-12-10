export const DEFAULT_ONLINE_SECONDS = 45
export const DEFAULT_HEARTBEAT_SECONDS = 15
export const PRESENCE_TICK_MS = 5_000

export function newerLastSeen(
    snapshot: string | null | undefined,
    reported: string | null | undefined
): string | null {
    const snapshotMs = snapshot ? Date.parse(snapshot) : NaN
    const reportedMs = reported ? Date.parse(reported) : NaN
    const snapshotOk = Number.isFinite(snapshotMs)
    const reportedOk = Number.isFinite(reportedMs)
    if (snapshotOk && (!reportedOk || snapshotMs >= reportedMs)) return snapshot ?? null
    if (reportedOk) return reported ?? null
    return null
}

// null means an old client that has never sent a heartbeat ("unknown").
// A set last_seen wins over the server flag so a dot can expire locally.
export function isOnline(
    lastSeen: string | null | undefined,
    serverFlag: boolean | null | undefined,
    nowServerMs: number,
    onlineSeconds = DEFAULT_ONLINE_SECONDS
): boolean | null {
    if (lastSeen) {
        return nowServerMs - Date.parse(lastSeen) < onlineSeconds * 1000
    }
    return serverFlag ?? null
}

export function resolveOnline({
    self,
    visible,
    left = false,
    reportedLeft = false,
    lastSeen,
    reported,
    serverFlag,
    nowMs,
    onlineSeconds,
}: {
    self: boolean
    visible: boolean
    left?: boolean
    reportedLeft?: boolean
    lastSeen: string | null | undefined
    reported: string | null | undefined
    serverFlag: boolean | null | undefined
    nowMs: number
    onlineSeconds?: number
}): boolean | null {
    if (left || reportedLeft) return false
    if (self && visible) return true
    return isOnline(newerLastSeen(lastSeen, reported), serverFlag, nowMs, onlineSeconds)
}
