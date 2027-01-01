import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    DATABASE_CHOICE_COOKIE,
    isDatabaseSwitchHost,
    resolveUsesTestDatabase,
    usesTestDatabaseFromRequest,
} from './databaseChoice.ts'

describe('database switch hosts', () => {
    it('allows the default test deployment host', () => {
        assert.equal(isDatabaseSwitchHost('j390jefj890wef.vercel.app'), true)
    })

    it('never allows the production site hosts', () => {
        assert.equal(isDatabaseSwitchHost('idolguessr.fun'), false)
        assert.equal(isDatabaseSwitchHost('www.idolguessr.fun'), false)
        assert.equal(
            isDatabaseSwitchHost(
                'idolguessr.fun',
                'idolguessr.fun,j390jefj890wef.vercel.app'
            ),
            false
        )
    })

    it('can be configured with an env-style host list', () => {
        assert.equal(
            isDatabaseSwitchHost('preview.example.test', 'preview.example.test'),
            true
        )
        assert.equal(
            isDatabaseSwitchHost('j390jefj890wef.vercel.app', 'preview.example.test'),
            false
        )
    })
})

describe('resolveUsesTestDatabase', () => {
    it('defaults the test deployment to the production database', () => {
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'j390jefj890wef.vercel.app',
            }),
            false
        )
    })

    it('honors the cookie only on an allowed test host', () => {
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'j390jefj890wef.vercel.app',
                cookieValue: 'test',
            }),
            true
        )
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'j390jefj890wef.vercel.app',
                cookieHeader: `${DATABASE_CHOICE_COOKIE}=test`,
            }),
            true
        )
    })

    it('ignores cookies and keeps production on idolguessr.fun', () => {
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'www.idolguessr.fun',
                cookieValue: 'test',
                fallback: true,
            }),
            false
        )
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'idolguessr.fun',
                cookieValue: 'test',
                fallback: true,
            }),
            false
        )
    })

    it('ignores the cookie on every other host', () => {
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'localhost',
                cookieValue: 'production',
                fallback: true,
            }),
            true
        )
        assert.equal(
            resolveUsesTestDatabase({
                hostname: 'idolguessr-git-dev.vercel.app',
                cookieValue: 'test',
                fallback: false,
            }),
            false
        )
    })
})

describe('usesTestDatabaseFromRequest', () => {
    it('reads the host and cookie from the request', () => {
        const request = {
            headers: {
                get(name: string) {
                    if (name === 'host') return 'j390jefj890wef.vercel.app'
                    return null
                },
            },
            cookies: {
                get(name: string) {
                    if (name === DATABASE_CHOICE_COOKIE) return { value: 'test' }
                    return undefined
                },
            },
        }
        assert.equal(usesTestDatabaseFromRequest(request), true)
    })

    it('ignores a test cookie on the production host', () => {
        const request = {
            headers: {
                get(name: string) {
                    if (name === 'host') return 'www.idolguessr.fun'
                    if (name === 'x-forwarded-host') {
                        return 'j390jefj890wef.vercel.app'
                    }
                    return null
                },
            },
            cookies: {
                get(name: string) {
                    if (name === DATABASE_CHOICE_COOKIE) return { value: 'test' }
                    return undefined
                },
            },
        }
        assert.equal(usesTestDatabaseFromRequest(request), false)
    })
})
