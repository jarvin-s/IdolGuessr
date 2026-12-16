import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    existingAccountSignInUrl,
    existingGoogleRecovery,
    isIdentityAlreadyLinkedError,
} from './identityLinkError.ts'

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

describe('existingGoogleRecovery', () => {
    const stuck =
        'https://idolguessr.com/?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user&sb='

    it('starts a real Google sign-in from the Supabase error URL', () => {
        assert.equal(existingGoogleRecovery(stuck, false), 'start')
        assert.equal(
            existingGoogleRecovery(
                'http://localhost:3000/auth/callback?error_code=identity_already_exists&error_description=Identity%20is%20already%20linked%20to%20another%20user',
                false
            ),
            'start'
        )
        assert.equal(
            existingGoogleRecovery('http://localhost:3000/sign-in?auth=existing#go', false),
            'start'
        )
    })

    it('stops after one automatic attempt', () => {
        assert.equal(existingGoogleRecovery(stuck, true), 'stop')
        assert.equal(
            existingGoogleRecovery('http://localhost:3000/sign-in?auth=existing#go', true),
            'stop'
        )
    })

    it('ignores ordinary pages and other auth errors', () => {
        assert.equal(existingGoogleRecovery('http://localhost:3000/', false), 'ignore')
        assert.equal(
            existingGoogleRecovery(
                'http://localhost:3000/sign-in?auth=error#error=access_denied&error_code=access_denied&error_description=The+user+cancelled',
                false
            ),
            'ignore'
        )
        assert.equal(existingGoogleRecovery('not a url', false), 'ignore')
    })
})

describe('existingAccountSignInUrl', () => {
    it('keeps a fragment so the browser drops the Supabase error hash', () => {
        assert.equal(
            existingAccountSignInUrl('http://localhost:3000'),
            'http://localhost:3000/sign-in?auth=existing#go'
        )
    })
})
