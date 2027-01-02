import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveVisualGroupsSync } from './visualGroups.ts'

describe('resolveVisualGroupsSync', () => {
    it('lets a non-empty server pick replace the local cache', () => {
        assert.deepEqual(resolveVisualGroupsSync(['IVE', 'aespa'], ['BTS'], true), {
            groups: ['IVE', 'aespa'],
            known: true,
            pushLocal: false,
        })
    })

    it('keeps a non-empty local pick when the server copy is empty', () => {
        assert.deepEqual(resolveVisualGroupsSync([], ['NewJeans'], true), {
            groups: ['NewJeans'],
            known: true,
            pushLocal: true,
        })
    })

    it('does not treat a missing server copy as All groups', () => {
        assert.deepEqual(resolveVisualGroupsSync(null, ['TWICE'], true), {
            groups: ['TWICE'],
            known: true,
            pushLocal: true,
        })
    })

    it('accepts All groups when both copies are empty', () => {
        assert.deepEqual(resolveVisualGroupsSync([], [], true), {
            groups: [],
            known: true,
            pushLocal: false,
        })
    })
})
