import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HIDDEN_IDOL_NAME, visibleIdolName } from './encoding.ts'

describe('visibleIdolName', () => {
    it('keeps a real idol name', () => {
        assert.equal(visibleIdolName('Giselle'), 'Giselle')
    })

    it('drops the hidden Visual placeholder', () => {
        assert.equal(visibleIdolName(HIDDEN_IDOL_NAME), '')
        assert.equal(visibleIdolName(` ${HIDDEN_IDOL_NAME} `), '')
    })

    it('treats missing names as empty', () => {
        assert.equal(visibleIdolName(''), '')
        assert.equal(visibleIdolName(null), '')
    })
})
