import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
    issuedIdolAllowed,
    issuedQueueNeedsBind,
    lostRoundNeedsFreshBind,
    playAgainBindsNewRound,
} from './roundRestart.ts'

describe('issuedIdolAllowed', () => {
    const queue = [10, 11, 12]

    it('allows the current idol and the next issued idol only', () => {
        assert.equal(issuedIdolAllowed(10, queue, 0, 10), true)
        assert.equal(issuedIdolAllowed(10, queue, 0, 11), true)
        assert.equal(issuedIdolAllowed(10, queue, 0, 12), false)
    })

    it('does not treat the cursor idol as current when nothing is bound', () => {
        assert.equal(issuedIdolAllowed(null, queue, 0, 10), false)
        assert.equal(issuedIdolAllowed(null, queue, 0, 11), true)
    })

    it('allows an idol that is not in the issued queue', () => {
        assert.equal(issuedIdolAllowed(10, queue, 0, 99), true)
        assert.equal(issuedIdolAllowed(null, [], 0, 10), true)
    })
})

describe('lostRoundNeedsFreshBind', () => {
    it('binds again after a loss even when idols were already issued', () => {
        assert.equal(
            lostRoundNeedsFreshBind({
                lastOutcome: 'lost',
                currentId: null,
                issuedCount: 5,
            }),
            true,
        )
    })

    it('leaves an in-progress round and a won queue alone', () => {
        assert.equal(
            lostRoundNeedsFreshBind({
                lastOutcome: null,
                currentId: 10,
                issuedCount: 5,
            }),
            false,
        )
        assert.equal(
            lostRoundNeedsFreshBind({
                lastOutcome: 'won',
                currentId: null,
                issuedCount: 4,
            }),
            false,
        )
    })

    it('starts a round when the slot is missing or empty', () => {
        assert.equal(lostRoundNeedsFreshBind(null), true)
        assert.equal(
            lostRoundNeedsFreshBind({
                lastOutcome: null,
                currentId: null,
                issuedCount: 0,
            }),
            true,
        )
    })
})

describe('issuedQueueNeedsBind', () => {
    const skippedQueue = {
        lastOutcome: null,
        currentId: null,
        issuedCount: 4,
    }

    it('binds the cursor idol when a skip left the queue with no current idol', () => {
        assert.equal(issuedQueueNeedsBind(skippedQueue), true)
        assert.equal(lostRoundNeedsFreshBind(skippedQueue), false)
    })

    it('binds a won queue that has no current idol', () => {
        assert.equal(
            issuedQueueNeedsBind({
                lastOutcome: 'won',
                currentId: null,
                issuedCount: 4,
            }),
            true,
        )
    })

    it('leaves a bound idol, a lost round, and an empty queue to the other paths', () => {
        assert.equal(
            issuedQueueNeedsBind({
                lastOutcome: null,
                currentId: 10,
                issuedCount: 4,
            }),
            false,
        )
        assert.equal(
            issuedQueueNeedsBind({
                lastOutcome: 'lost',
                currentId: null,
                issuedCount: 4,
            }),
            false,
        )
        assert.equal(
            issuedQueueNeedsBind({
                lastOutcome: null,
                currentId: null,
                issuedCount: 0,
            }),
            false,
        )
        assert.equal(issuedQueueNeedsBind(null), false)
    })
})

describe('playAgainBindsNewRound', () => {
    it('binds after a loss in unlimited and not when filters change mid-round', () => {
        assert.equal(
            playAgainBindsNewRound({
                unlimited: true,
                gameLost: true,
                awaitingPlayAgain: false,
            }),
            true,
        )
        assert.equal(
            playAgainBindsNewRound({
                unlimited: true,
                gameLost: false,
                awaitingPlayAgain: true,
            }),
            true,
        )
        assert.equal(
            playAgainBindsNewRound({
                unlimited: true,
                gameLost: false,
                awaitingPlayAgain: false,
            }),
            false,
        )
        assert.equal(
            playAgainBindsNewRound({
                unlimited: false,
                gameLost: true,
                awaitingPlayAgain: false,
            }),
            false,
        )
    })
})
