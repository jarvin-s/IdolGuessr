import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity'

let matcher: RegExpMatcher | null = null

export function nicknameMatcher() {
    if (!matcher) {
        matcher = new RegExpMatcher({
            ...englishDataset.build(),
            ...englishRecommendedTransformers,
        })
    }
    return matcher
}

export function nicknameBlocked(nickname: string) {
    return nicknameMatcher().hasMatch(nickname)
}
