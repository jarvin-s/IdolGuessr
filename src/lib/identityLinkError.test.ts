import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isIdentityAlreadyLinkedError } from './identityLinkError.ts'

describe('isIdentityAlreadyLinkedError', () => {
    it('matches the identity_already_exists code', () => {
        assert.equal(
            isIdentityAlreadyLinkedError('identity_already_exists', ''),
            true
        )
        assert.equal(
            isIdentityAlreadyLinkedError('identity_already_exists', null),
            true
        )
    })

    it('matches the already-linked description when the code differs', () => {
        assert.equal(
            isIdentityAlreadyLinkedError(
                'unexpected_failure',
                'Identity is already linked to another user'
            ),
            true
        )
        assert.equal(
            isIdentityAlreadyLinkedError(
                null,
                'identity is ALREADY LINKED TO ANOTHER USER'
            ),
            true
        )
    })

    it('ignores other auth errors', () => {
        assert.equal(isIdentityAlreadyLinkedError(null, null), false)
        assert.equal(isIdentityAlreadyLinkedError('', ''), false)
        assert.equal(
            isIdentityAlreadyLinkedError('access_denied', 'The user cancelled'),
            false
        )
        assert.equal(
            isIdentityAlreadyLinkedError(null, 'email already registered'),
            false
        )
    })
})
