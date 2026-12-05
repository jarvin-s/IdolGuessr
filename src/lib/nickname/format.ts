export const NICKNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/

export function nicknameFormatMessage(nickname: string) {
    const name = nickname.trim()
    if (!name) return 'Choose a nickname.'
    if (!NICKNAME_PATTERN.test(name)) {
        return 'Use 3-20 letters, numbers, or underscores.'
    }
    return ''
}
